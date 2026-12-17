import assert from "node:assert/strict";
import { after, afterEach, before, describe, it } from "node:test";
import { PrismaClient, Role, type IbcCustodia, type IbcMotivoBaixa } from "@prisma/client";
import { IbcAberturaRepository } from "../../../../src/features/ibc/repositories/IbcAberturaRepository";
import { ListAberturasPainelUseCase } from "../../../../src/features/ibc/useCases/ListAberturasPainel.use-case";
import type { AberturaPainel, AberturaPainelLinha } from "../../../../src/features/ibc/types/AberturaPainel.types";
import { AppError } from "../../../../src/utils/AppError";
import { ensureIbcCadastroSchema } from "../../../helpers/ensureIbcCadastroSchema";

const PREFIX = "test-ibc-113-";
const CARGA_ID = `${PREFIX}carga`;
const COD_CAR = 11311313;
const NOW = new Date("2026-10-14T12:00:00.000Z");
const DAY_MS = 24 * 60 * 60 * 1000;
const REP_A = 11317;
const REP_B = 11304;
const VAZIO: AberturaPainel = {
  cards: { total: 0, noPrazo: 0, atencao: 0, prazoVencido: 0 },
  clientes: [],
};

const prisma = new PrismaClient();

function assertTestDatabase(): void {
  const databaseUrl = new URL(process.env.DATABASE_URL ?? "");
  if (databaseUrl.pathname !== "/workapool_test") {
    throw new Error(`Integration tests require workapool_test, received ${databaseUrl.pathname}`);
  }
}

function ficouHa(dias: number): Date {
  return new Date(NOW.getTime() - dias * DAY_MS);
}

function useCase() {
  return new ListAberturasPainelUseCase(new IbcAberturaRepository(prisma));
}

/** O banco de teste pode ter outras aberturas. A prova olha só o prefixo. */
function painelDaProva(painel: AberturaPainel): AberturaPainel {
  const clientes = painel.clientes.flatMap((cliente) => {
    const ibcs = cliente.ibcs.filter((ibc) => ibc.identificador.startsWith(PREFIX));
    if (ibcs.length === 0) return [];
    assert.equal(ibcs.length, cliente.ibcs.length);
    return [cliente];
  });
  const linhas = clientes.flatMap((cliente) => cliente.ibcs);
  const extras = painel.clientes
    .flatMap((cliente) => cliente.ibcs)
    .filter((ibc) => !ibc.identificador.startsWith(PREFIX));
  assert.equal(painel.cards.total, linhas.length + extras.length);
  assert.equal(
    painel.cards.noPrazo,
    linhas.filter((ibc) => ibc.faixa === "NO_PRAZO").length +
      extras.filter((ibc) => ibc.faixa === "NO_PRAZO").length,
  );
  assert.equal(
    painel.cards.atencao,
    linhas.filter((ibc) => ibc.faixa === "ATENCAO").length +
      extras.filter((ibc) => ibc.faixa === "ATENCAO").length,
  );
  assert.equal(
    painel.cards.prazoVencido,
    linhas.filter((ibc) => ibc.faixa === "PRAZO_VENCIDO").length +
      extras.filter((ibc) => ibc.faixa === "PRAZO_VENCIDO").length,
  );
  return {
    cards: {
      total: linhas.length,
      noPrazo: linhas.filter((ibc) => ibc.faixa === "NO_PRAZO").length,
      atencao: linhas.filter((ibc) => ibc.faixa === "ATENCAO").length,
      prazoVencido: linhas.filter((ibc) => ibc.faixa === "PRAZO_VENCIDO").length,
    },
    clientes,
  };
}

async function ensureLeituraSchema(): Promise<void> {
  await ensureIbcCadastroSchema(prisma);
  await prisma.$executeRawUnsafe(`ALTER TYPE "IbcCustodia" ADD VALUE IF NOT EXISTS 'CLIENTE'`);
  await prisma.$executeRawUnsafe(`
    DO $$ BEGIN
      CREATE TYPE "IbcMotivoBaixa" AS ENUM ('VENDA', 'TROCA');
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$
  `);
  await prisma.$executeRawUnsafe(
    `ALTER TABLE "Ibc" ADD COLUMN IF NOT EXISTS "motivoBaixa" "IbcMotivoBaixa"`,
  );
  await prisma.$executeRawUnsafe(
    `ALTER TABLE "AlocacaoIbc" ADD COLUMN IF NOT EXISTS "encerradaEm" TIMESTAMP(3)`,
  );
  await prisma.$executeRawUnsafe(
    `ALTER TABLE "AlocacaoIbc" ADD COLUMN IF NOT EXISTS "emprestimoVenceEm" TIMESTAMP(3)`,
  );
  await prisma.$executeRawUnsafe(
    `ALTER TABLE "AlocacaoIbc" ADD COLUMN IF NOT EXISTS "emprestimoIniciadoEm" TIMESTAMP(3)`,
  );
  await prisma.$executeRawUnsafe(`DROP INDEX IF EXISTS "AlocacaoIbc_ibcId_key"`);
}

async function cleanupFixtures(): Promise<void> {
  await prisma.ibc.updateMany({
    where: { identificador: { startsWith: PREFIX } },
    data: { convertedToContainerId: null },
  });
  await prisma.alocacaoIbc.deleteMany({
    where: {
      OR: [{ ibc: { identificador: { startsWith: PREFIX } } }, { cargaId: CARGA_ID }],
    },
  });
  await prisma.ibc.deleteMany({ where: { identificador: { startsWith: PREFIX } } });
  await prisma.cargasFechadas.deleteMany({ where: { cargaId: CARGA_ID } });
  await prisma.cargaPedidoIbc.deleteMany({ where: { cargaId: CARGA_ID } });
  await prisma.cargas.deleteMany({ where: { id: CARGA_ID } });
  await prisma.user.deleteMany({ where: { user: { startsWith: PREFIX } } });
}

type AlocacaoSeed = {
  numPed: string | null;
  emprestimoIniciadoEm?: Date | null;
  encerradaEm?: Date | null;
  alocadoEm?: Date;
};

async function seedInfra(): Promise<string> {
  const user = await prisma.user.create({
    data: { user: `${PREFIX}logistica`, password: "hashed", role: Role.LOGISTICA, name: "Log 113" },
  });
  await prisma.cargas.create({
    data: {
      id: CARGA_ID,
      codCar: COD_CAR,
      destino: "Blumenau",
      pesoMax: 1000,
      custoMin: 0,
      situacao: "FECHADA",
    },
  });
  return user.id;
}

async function seedFoto(
  pedidos: ReadonlyArray<{ numPed: string; codCli: string; cliente: string; codRep: number }>,
): Promise<void> {
  await prisma.cargaPedidoIbc.createMany({
    data: pedidos.map((pedido) => ({
      cargaId: CARGA_ID,
      numPed: pedido.numPed,
      codCli: pedido.codCli,
      cliente: pedido.cliente,
      quantidadeEsperadaTotal: 1,
      quantidadeEsperadaVenda: 0,
      quantidadeEsperadaEmprestimo: 1,
    })),
  });
  await prisma.cargasFechadas.create({
    data: {
      cargaId: CARGA_ID,
      createdAt: new Date("2026-06-01T00:00:00.000Z"),
      pedidos: pedidos.map((pedido) => ({ numPed: pedido.numPed, codRep: pedido.codRep })),
    },
  });
}

async function seedIbc(
  userId: string,
  input: {
    identificador: string;
    custodia?: IbcCustodia;
    motivoBaixa?: IbcMotivoBaixa | null;
    baixadoEm?: Date | null;
    convertedToContainerId?: string | null;
    alocacoes: readonly AlocacaoSeed[];
  },
): Promise<string> {
  const ibc = await prisma.ibc.create({
    data: {
      identificador: input.identificador,
      aptidao: "APTO",
      custodia: input.custodia ?? "CLIENTE",
      motivoBaixa: input.motivoBaixa ?? null,
      baixadoEm: input.baixadoEm ?? null,
      convertedToContainerId: input.convertedToContainerId ?? null,
    },
  });
  for (const alocacao of input.alocacoes) {
    await prisma.alocacaoIbc.create({
      data: {
        ibcId: ibc.id,
        cargaId: CARGA_ID,
        numPed: alocacao.numPed,
        alocadoPorId: userId,
        alocadoEm: alocacao.alocadoEm,
        emprestimoIniciadoEm: alocacao.emprestimoIniciadoEm ?? null,
        encerradaEm: alocacao.encerradaEm ?? null,
      },
    });
  }
  return ibc.id;
}

function linha(
  identificador: string,
  dias: number,
  faixa: AberturaPainelLinha["faixa"],
  codRep: number | null,
  ficouEm: Date = ficouHa(dias),
): AberturaPainelLinha {
  return {
    identificador: `${PREFIX}${identificador}`,
    ficouEm: ficouEm.toISOString(),
    diasNoCliente: dias,
    faixa,
    codRep,
  };
}

describe("painel de aberturas (WOR-113)", { concurrency: 1 }, () => {
  before(async () => {
    assertTestDatabase();
    await ensureLeituraSchema();
    await cleanupFixtures();
  });

  afterEach(async () => {
    await cleanupFixtures();
  });

  after(async () => {
    await prisma.$disconnect();
  });

  it("agrupa duas aberturas do mesmo cliente, a mais antiga primeiro, com os cards", async () => {
    const user = await prisma.user.create({
      data: { user: `${PREFIX}logistica`, password: "hashed", role: Role.LOGISTICA, name: "Log 113" },
    });
    await prisma.cargas.create({
      data: {
        id: CARGA_ID,
        codCar: COD_CAR,
        destino: "Blumenau",
        pesoMax: 1000,
        custoMin: 0,
        situacao: "FECHADA",
      },
    });
    await prisma.cargaPedidoIbc.createMany({
      data: [
        {
          cargaId: CARGA_ID,
          numPed: "11340",
          codCli: "113-C1",
          cliente: "Cliente Aberto",
          quantidadeEsperadaTotal: 1,
          quantidadeEsperadaVenda: 0,
          quantidadeEsperadaEmprestimo: 1,
        },
        {
          cargaId: CARGA_ID,
          numPed: "113100",
          codCli: "113-C1",
          cliente: "Cliente Aberto",
          quantidadeEsperadaTotal: 1,
          quantidadeEsperadaVenda: 0,
          quantidadeEsperadaEmprestimo: 1,
        },
      ],
    });
    await prisma.cargasFechadas.create({
      data: {
        cargaId: CARGA_ID,
        createdAt: new Date("2026-03-01T00:00:00.000Z"),
        pedidos: [
          { numPed: "11340", codRep: 1 },
          { numPed: "113100", codRep: 1 },
        ],
      },
    });
    await prisma.cargasFechadas.create({
      data: {
        cargaId: CARGA_ID,
        createdAt: new Date("2026-06-01T00:00:00.000Z"),
        pedidos: [
          { numPed: "11340", codRep: 17 },
          { numPed: "113100", codRep: 17 },
        ],
      },
    });
    await prisma.ibc.create({
      data: {
        identificador: `${PREFIX}quarenta`,
        aptidao: "APTO",
        custodia: "CLIENTE",
        alocacoes: {
          create: {
            cargaId: CARGA_ID,
            numPed: "11340",
            alocadoPorId: user.id,
            alocadoEm: new Date("2026-09-04T12:00:00.000Z"),
            emprestimoIniciadoEm: ficouHa(40),
          },
        },
      },
    });
    await prisma.ibc.create({
      data: {
        identificador: `${PREFIX}cem`,
        aptidao: "APTO",
        custodia: "CLIENTE",
        alocacoes: {
          create: {
            cargaId: CARGA_ID,
            numPed: "113100",
            alocadoPorId: user.id,
            alocadoEm: new Date("2026-07-06T12:00:00.000Z"),
            emprestimoIniciadoEm: ficouHa(100),
          },
        },
      },
    });

    const resultado = await useCase().execute({ role: Role.ADMIN, now: NOW });

    assert.deepEqual(painelDaProva(resultado), {
      cards: { total: 2, noPrazo: 0, atencao: 1, prazoVencido: 1 },
      clientes: [
        {
          codCli: "113-C1",
          cliente: "Cliente Aberto",
          quantidade: 2,
          piorFaixa: "PRAZO_VENCIDO",
          ibcs: [
            {
              identificador: `${PREFIX}cem`,
              ficouEm: ficouHa(100).toISOString(),
              diasNoCliente: 100,
              faixa: "PRAZO_VENCIDO",
              codRep: 17,
            },
            {
              identificador: `${PREFIX}quarenta`,
              ficouEm: ficouHa(40).toISOString(),
              diasNoCliente: 40,
              faixa: "ATENCAO",
              codRep: 17,
            },
          ],
        },
      ],
    });
  });

  it("separa no prazo, atenção e prazo vencido nos limites de 29, 30, 89 e 90 dias", async () => {
    const userId = await seedInfra();
    const quaseNoventa = new Date(ficouHa(90).getTime() + 1);
    const futuro = new Date(NOW.getTime() + DAY_MS);
    await seedFoto([{ numPed: "113-faixa", codCli: "113-F", cliente: "Faixas", codRep: 17 }]);
    const casos: ReadonlyArray<{ id: string; ficouEm: Date }> = [
      { id: "d90", ficouEm: ficouHa(90) },
      { id: "quase90", ficouEm: quaseNoventa },
      { id: "d89", ficouEm: ficouHa(89) },
      { id: "d30", ficouEm: ficouHa(30) },
      { id: "d29", ficouEm: ficouHa(29) },
      { id: "futuro", ficouEm: futuro },
    ];
    for (const caso of casos) {
      await seedIbc(userId, {
        identificador: `${PREFIX}${caso.id}`,
        alocacoes: [{ numPed: "113-faixa", emprestimoIniciadoEm: caso.ficouEm }],
      });
    }

    const resultado = await useCase().execute({ role: Role.ADMIN, now: NOW });

    assert.deepEqual(painelDaProva(resultado), {
      cards: { total: 6, noPrazo: 2, atencao: 3, prazoVencido: 1 },
      clientes: [
        {
          codCli: "113-F",
          cliente: "Faixas",
          quantidade: 6,
          piorFaixa: "PRAZO_VENCIDO",
          ibcs: [
            linha("d90", 90, "PRAZO_VENCIDO", 17),
            linha("quase90", 89, "ATENCAO", 17, quaseNoventa),
            linha("d89", 89, "ATENCAO", 17),
            linha("d30", 30, "ATENCAO", 17),
            linha("d29", 29, "NO_PRAZO", 17),
            linha("futuro", 0, "NO_PRAZO", 17, futuro),
          ],
        },
      ],
    });
  });

  it("deixa de fora venda, em viagem, alocação encerrada, substituído e quem não ficou", async () => {
    const userId = await seedInfra();
    const ancoraId = await seedIbc(userId, {
      identificador: `${PREFIX}ancora`,
      custodia: "PATIO",
      alocacoes: [],
    });
    await seedFoto([{ numPed: "113-fora", codCli: "113-X", cliente: "Mistura", codRep: 17 }]);
    await seedIbc(userId, {
      identificador: `${PREFIX}troca`,
      motivoBaixa: "TROCA",
      alocacoes: [{ numPed: "113-fora", emprestimoIniciadoEm: ficouHa(20) }],
    });
    await seedIbc(userId, {
      identificador: `${PREFIX}ficou`,
      alocacoes: [{ numPed: "113-fora", emprestimoIniciadoEm: ficouHa(12) }],
    });
    await seedIbc(userId, {
      identificador: `${PREFIX}reaberto`,
      alocacoes: [
        {
          numPed: "113-fora",
          emprestimoIniciadoEm: ficouHa(200),
          encerradaEm: new Date("2026-02-02T00:00:00.000Z"),
          alocadoEm: new Date("2026-01-01T00:00:00.000Z"),
        },
        {
          numPed: "113-fora",
          emprestimoIniciadoEm: ficouHa(3),
          alocadoEm: new Date("2026-10-01T00:00:00.000Z"),
        },
      ],
    });
    await seedIbc(userId, {
      identificador: `${PREFIX}venda`,
      motivoBaixa: "VENDA",
      alocacoes: [{ numPed: "113-fora", emprestimoIniciadoEm: ficouHa(80) }],
    });
    await seedIbc(userId, {
      identificador: `${PREFIX}viagem`,
      custodia: "EM_VIAGEM",
      alocacoes: [{ numPed: "113-fora", emprestimoIniciadoEm: ficouHa(80) }],
    });
    await seedIbc(userId, {
      identificador: `${PREFIX}encerrado`,
      alocacoes: [
        {
          numPed: "113-fora",
          emprestimoIniciadoEm: ficouHa(80),
          encerradaEm: new Date("2026-05-02T00:00:00.000Z"),
        },
      ],
    });
    await seedIbc(userId, {
      identificador: `${PREFIX}substituido`,
      convertedToContainerId: ancoraId,
      alocacoes: [{ numPed: "113-fora", emprestimoIniciadoEm: ficouHa(80) }],
    });
    await seedIbc(userId, {
      identificador: `${PREFIX}sem-instante`,
      alocacoes: [{ numPed: "113-fora", emprestimoIniciadoEm: null }],
    });
    await seedIbc(userId, {
      identificador: `${PREFIX}baixado`,
      baixadoEm: NOW,
      alocacoes: [{ numPed: "113-fora", emprestimoIniciadoEm: ficouHa(80) }],
    });

    const resultado = await useCase().execute({ role: Role.ADMIN, now: NOW });

    assert.deepEqual(painelDaProva(resultado), {
      cards: { total: 3, noPrazo: 3, atencao: 0, prazoVencido: 0 },
      clientes: [
        {
          codCli: "113-X",
          cliente: "Mistura",
          quantidade: 3,
          piorFaixa: "NO_PRAZO",
          ibcs: [
            linha("troca", 20, "NO_PRAZO", 17),
            linha("ficou", 12, "NO_PRAZO", 17),
            linha("reaberto", 3, "NO_PRAZO", 17),
          ],
        },
      ],
    });
  });

  it("mostra ao VENDAS só o próprio codRep e devolve vazio sem representante", async () => {
    const userId = await seedInfra();
    await seedFoto([
      { numPed: "113A100", codCli: "113-A", cliente: "Alfa", codRep: REP_B },
      { numPed: "113A10", codCli: "113-A", cliente: "Alfa", codRep: REP_A },
      { numPed: "113B40", codCli: "113-B", cliente: "Beta", codRep: REP_A },
    ]);
    await seedIbc(userId, {
      identificador: `${PREFIX}a-antigo`,
      alocacoes: [{ numPed: "113A100", emprestimoIniciadoEm: ficouHa(100) }],
    });
    await seedIbc(userId, {
      identificador: `${PREFIX}a-recente`,
      alocacoes: [{ numPed: "113A10", emprestimoIniciadoEm: ficouHa(10) }],
    });
    await seedIbc(userId, {
      identificador: `${PREFIX}b`,
      alocacoes: [{ numPed: "113B40", emprestimoIniciadoEm: ficouHa(40) }],
    });

    const doRepresentante = await useCase().execute({ role: Role.VENDAS, codRep: REP_A, now: NOW });
    assert.deepEqual(painelDaProva(doRepresentante), {
      cards: { total: 2, noPrazo: 1, atencao: 1, prazoVencido: 0 },
      clientes: [
        {
          codCli: "113-B",
          cliente: "Beta",
          quantidade: 1,
          piorFaixa: "ATENCAO",
          ibcs: [linha("b", 40, "ATENCAO", REP_A)],
        },
        {
          codCli: "113-A",
          cliente: "Alfa",
          quantidade: 1,
          piorFaixa: "NO_PRAZO",
          ibcs: [linha("a-recente", 10, "NO_PRAZO", REP_A)],
        },
      ],
    });

    const doOutro = await useCase().execute({ role: Role.VENDAS, codRep: REP_B, now: NOW });
    assert.deepEqual(painelDaProva(doOutro), {
      cards: { total: 1, noPrazo: 0, atencao: 0, prazoVencido: 1 },
      clientes: [
        {
          codCli: "113-A",
          cliente: "Alfa",
          quantidade: 1,
          piorFaixa: "PRAZO_VENCIDO",
          ibcs: [linha("a-antigo", 100, "PRAZO_VENCIDO", REP_B)],
        },
      ],
    });

    for (const codRep of [undefined, 0, -1, 1.5] as const) {
      const vazio = await useCase().execute({ role: Role.VENDAS, codRep, now: NOW });
      assert.deepEqual(vazio, VAZIO);
    }
  });

  it("entrega as duas linhas aos papéis da operação e recusa USER e MOTORISTA", async () => {
    const userId = await seedInfra();
    await seedFoto([
      { numPed: "113A100", codCli: "113-A", cliente: "Alfa", codRep: REP_B },
      { numPed: "113A10", codCli: "113-A", cliente: "Alfa", codRep: REP_A },
    ]);
    await seedIbc(userId, {
      identificador: `${PREFIX}a-antigo`,
      alocacoes: [{ numPed: "113A100", emprestimoIniciadoEm: ficouHa(100) }],
    });
    await seedIbc(userId, {
      identificador: `${PREFIX}a-recente`,
      alocacoes: [{ numPed: "113A10", emprestimoIniciadoEm: ficouHa(10) }],
    });
    const esperado: AberturaPainel = {
      cards: { total: 2, noPrazo: 1, atencao: 0, prazoVencido: 1 },
      clientes: [
        {
          codCli: "113-A",
          cliente: "Alfa",
          quantidade: 2,
          piorFaixa: "PRAZO_VENCIDO",
          ibcs: [
            linha("a-antigo", 100, "PRAZO_VENCIDO", REP_B),
            linha("a-recente", 10, "NO_PRAZO", REP_A),
          ],
        },
      ],
    };

    for (const role of [Role.ALMOX, Role.ADMIN, Role.LOGISTICA, Role.GERENTE_DPTO] as const) {
      const resultado = await useCase().execute({ role, now: NOW });
      assert.deepEqual(painelDaProva(resultado), esperado);
    }

    for (const role of [Role.USER, Role.MOTORISTA] as const) {
      await assert.rejects(
        () => useCase().execute({ role, now: NOW }),
        (err: unknown) => {
          assert.ok(err instanceof AppError);
          assert.equal(err.statusCode, 403);
          assert.equal(err.code, "IBC_ABERTURAS_FORBIDDEN");
          return true;
        },
      );
    }
  });

  it("ordena os clientes pelo ficou mais antigo e mantém o grupo sem nome", async () => {
    const userId = await seedInfra();
    await seedFoto([
      { numPed: "113-alfa", codCli: "113-A", cliente: "Alfa", codRep: 17 },
      { numPed: "113-beta", codCli: "113-B", cliente: "Beta", codRep: 17 },
      { numPed: "113-sem", codCli: "113-SEM", cliente: "   ", codRep: 17 },
    ]);
    await seedIbc(userId, {
      identificador: `${PREFIX}zzz-alfa`,
      alocacoes: [{ numPed: "113-alfa", emprestimoIniciadoEm: ficouHa(50) }],
    });
    await seedIbc(userId, {
      identificador: `${PREFIX}aaa-beta`,
      alocacoes: [{ numPed: "113-beta", emprestimoIniciadoEm: ficouHa(50) }],
    });
    await seedIbc(userId, {
      identificador: `${PREFIX}sem-nome`,
      alocacoes: [{ numPed: "113-sem", emprestimoIniciadoEm: ficouHa(20) }],
    });

    const resultado = await useCase().execute({ role: Role.ADMIN, now: NOW });

    assert.deepEqual(painelDaProva(resultado), {
      cards: { total: 3, noPrazo: 1, atencao: 2, prazoVencido: 0 },
      clientes: [
        {
          codCli: "113-A",
          cliente: "Alfa",
          quantidade: 1,
          piorFaixa: "ATENCAO",
          ibcs: [linha("zzz-alfa", 50, "ATENCAO", 17)],
        },
        {
          codCli: "113-B",
          cliente: "Beta",
          quantidade: 1,
          piorFaixa: "ATENCAO",
          ibcs: [linha("aaa-beta", 50, "ATENCAO", 17)],
        },
        {
          codCli: "113-SEM",
          cliente: null,
          quantidade: 1,
          piorFaixa: "NO_PRAZO",
          ibcs: [linha("sem-nome", 20, "NO_PRAZO", 17)],
        },
      ],
    });
  });
});
