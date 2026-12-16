import assert from "node:assert/strict";
import { after, afterEach, before, describe, it } from "node:test";
import { PrismaClient, Role } from "@prisma/client";
import { IbcAberturaRepository } from "../../../../src/features/ibc/repositories/IbcAberturaRepository";
import { ListAberturasPainelUseCase } from "../../../../src/features/ibc/useCases/ListAberturasPainel.use-case";
import type { AberturaPainel } from "../../../../src/features/ibc/types/AberturaPainel.types";
import { ensureIbcCadastroSchema } from "../../../helpers/ensureIbcCadastroSchema";

const PREFIX = "test-ibc-113-";
const CARGA_ID = `${PREFIX}carga`;
const COD_CAR = 11311313;
const NOW = new Date("2026-10-14T12:00:00.000Z");
const DAY_MS = 24 * 60 * 60 * 1000;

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
    painel.cards.folga,
    linhas.filter((ibc) => ibc.faixa === "FOLGA").length +
      extras.filter((ibc) => ibc.faixa === "FOLGA").length,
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
      folga: linhas.filter((ibc) => ibc.faixa === "FOLGA").length,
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

describe("painel de aberturas (WOR-113)", () => {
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
      cards: { total: 2, folga: 0, atencao: 1, prazoVencido: 1 },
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
});
