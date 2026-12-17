import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, afterEach, before, describe, it } from "node:test";
import { PrismaClient, Role } from "@prisma/client";
import type { EventBroker, EventHandler } from "../../../../src/features/events/eventBroker";
import { AlertaPedidoAberturaConsumer } from "../../../../src/features/ibc/realtime/AlertaPedidoAberturaConsumer";
import { AlertaPedidoAberturaRepository } from "../../../../src/features/ibc/repositories/AlertaPedidoAberturaRepository";
import { DispensarAlertaPedidoAberturaUseCase } from "../../../../src/features/ibc/useCases/DispensarAlertaPedidoAbertura.use-case";
import { GerarAlertasPedidoAberturaUseCase } from "../../../../src/features/ibc/useCases/GerarAlertasPedidoAbertura.use-case";
import { ListarAlertasPedidoAberturaUseCase } from "../../../../src/features/ibc/useCases/ListarAlertasPedidoAbertura.use-case";
import { AppError } from "../../../../src/utils/AppError";
import prismaPadrao from "../../../../src/config/prisma";
import { ensureIbcCadastroSchema } from "../../../helpers/ensureIbcCadastroSchema";
import { ensureProcessedEventSchema } from "../../../helpers/ensureProcessedEventSchema";

const PREFIX = "test-alerta-114-";
const COD_CAR = 11411401;
const COD_CAR_VENDA = 11411402;
const COD_CAR_ANTERIOR = 11411400;
const COD_CLI = "C114A";
const CLIENTE = "Alfa";
const NUM_PED_NOVO = "8001";
const NUM_PED_ABERTURA = "7001";
const COD_REP_NOVO = 41;
const COD_REP_ANTERIOR = 77;
const COD_REP_OUTRO = 999;
const FECHADA_EM = new Date("2026-12-01T15:00:00.000Z");
const FICOU_EM = new Date("2026-11-01T15:00:00.000Z");
const TEXTO = [
  "Cliente Alfa (C114A) já tinha abertura quando a carga 11411401 fechou.",
  "Pedidos novos: 8001 (representante 41).",
  "Aberturas anteriores: representante 77: 1 container.",
].join("\n");

const prisma = new PrismaClient();
const eventIds: string[] = [];

function assertTestDatabase(): void {
  const databaseUrl = new URL(process.env.DATABASE_URL ?? "");
  if (databaseUrl.pathname !== "/workapool_test") {
    throw new Error(
      `Integration tests require workapool_test, received ${databaseUrl.pathname}`,
    );
  }
}

async function ensureAlertaSchema(): Promise<void> {
  await ensureIbcCadastroSchema(prisma);
  await ensureProcessedEventSchema(prisma);
  await prisma.$executeRawUnsafe(
    `ALTER TABLE "AlocacaoIbc" ADD COLUMN IF NOT EXISTS "encerradaEm" TIMESTAMP(3)`,
  );
  await prisma.$executeRawUnsafe(
    `ALTER TABLE "AlocacaoIbc" ADD COLUMN IF NOT EXISTS "emprestimoIniciadoEm" TIMESTAMP(3)`,
  );
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "AlertaPedidoAbertura" (
      "id" TEXT NOT NULL,
      "cargaId" TEXT NOT NULL,
      "codCar" INTEGER NOT NULL,
      "codCli" TEXT NOT NULL,
      "cliente" TEXT NOT NULL,
      "texto" TEXT NOT NULL,
      "fechadaEm" TIMESTAMP(3) NOT NULL,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "AlertaPedidoAbertura_pkey" PRIMARY KEY ("id")
    )
  `);
  await prisma.$executeRawUnsafe(
    `CREATE UNIQUE INDEX IF NOT EXISTS "AlertaPedidoAbertura_cargaId_codCli_key" ON "AlertaPedidoAbertura"("cargaId", "codCli")`,
  );
  await prisma.$executeRawUnsafe(
    `CREATE INDEX IF NOT EXISTS "AlertaPedidoAbertura_fechadaEm_idx" ON "AlertaPedidoAbertura"("fechadaEm")`,
  );
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "AlertaPedidoAberturaCopia" (
      "id" TEXT NOT NULL,
      "alertaId" TEXT NOT NULL,
      "userId" TEXT NOT NULL,
      "dispensadoEm" TIMESTAMP(3),
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "AlertaPedidoAberturaCopia_pkey" PRIMARY KEY ("id")
    )
  `);
  await prisma.$executeRawUnsafe(
    `CREATE UNIQUE INDEX IF NOT EXISTS "AlertaPedidoAberturaCopia_alertaId_userId_key" ON "AlertaPedidoAberturaCopia"("alertaId", "userId")`,
  );
  await prisma.$executeRawUnsafe(
    `CREATE INDEX IF NOT EXISTS "AlertaPedidoAberturaCopia_userId_dispensadoEm_idx" ON "AlertaPedidoAberturaCopia"("userId", "dispensadoEm")`,
  );
}

async function cleanup(): Promise<void> {
  const cargasDoCenario = {
    OR: [{ cargaId: { startsWith: PREFIX } }, { codCar: { gte: 11411400, lt: 11411500 } }],
  };
  await prisma.alertaPedidoAberturaCopia.deleteMany({ where: { alerta: cargasDoCenario } });
  await prisma.alertaPedidoAbertura.deleteMany({ where: cargasDoCenario });
  if (eventIds.length > 0) {
    await prisma.processedEvent.deleteMany({
      where: { eventId: { in: eventIds.splice(0) } },
    });
  }
  await prisma.alocacaoIbc.deleteMany({ where: { cargaId: { startsWith: PREFIX } } });
  const cargas = await prisma.cargas.findMany({
    where: {
      OR: [{ id: { startsWith: PREFIX } }, { codCar: { gte: 11411400, lt: 11411500 } }],
    },
    select: { id: true },
  });
  const cargaIds = cargas.map((carga) => carga.id);
  if (cargaIds.length > 0) {
    await prisma.alocacaoIbc.deleteMany({ where: { cargaId: { in: cargaIds } } });
    await prisma.cargaPedidoIbc.deleteMany({ where: { cargaId: { in: cargaIds } } });
    await prisma.cargasFechadas.deleteMany({ where: { cargaId: { in: cargaIds } } });
    await prisma.cargas.deleteMany({ where: { id: { in: cargaIds } } });
  }
  await prisma.ibc.updateMany({
    where: { identificador: { startsWith: PREFIX } },
    data: { convertedToContainerId: null },
  });
  await prisma.ibc.deleteMany({ where: { identificador: { startsWith: PREFIX } } });
  await prisma.user.deleteMany({ where: { user: { startsWith: PREFIX } } });
}

function gerar(): GerarAlertasPedidoAberturaUseCase {
  return new GerarAlertasPedidoAberturaUseCase(new AlertaPedidoAberturaRepository(prisma));
}

function listar(): ListarAlertasPedidoAberturaUseCase {
  return new ListarAlertasPedidoAberturaUseCase(new AlertaPedidoAberturaRepository(prisma));
}

function dispensar(): DispensarAlertaPedidoAberturaUseCase {
  return new DispensarAlertaPedidoAberturaUseCase(new AlertaPedidoAberturaRepository(prisma));
}

async function criarUsuario(input: {
  sufixo: string;
  role: Role;
  codRep?: number;
  isActive?: boolean;
  name: string;
}): Promise<{ id: string }> {
  return prisma.user.create({
    data: {
      user: `${PREFIX}${input.sufixo}`,
      password: "hashed",
      role: input.role,
      name: input.name,
      codRep: input.codRep ?? 0,
      isActive: input.isActive ?? true,
    },
    select: { id: true },
  });
}

async function contarSaldosDoCenario(): Promise<number> {
  return prisma.ibcSaldoLancamento.count({
    where: {
      OR: [{ codCar: { gte: 11411400, lt: 11411500 } }, { codCli: { startsWith: "C114" } }],
    },
  });
}

type PedidoSeed = {
  numPed: string;
  codCli?: string | null;
  cliente?: string;
  total: number;
  venda: number;
  emprestimo: number;
  ibcInvalido?: boolean;
  codRep: number | null;
  naFoto?: boolean;
};

async function seedAbertura(input: {
  sufixo: string;
  codCar: number;
  codCli?: string;
  numPed?: string;
  codRep: number | null;
  ficouEm: Date | null;
  encerradaEm?: Date | null;
  custodia?: "CLIENTE" | "EM_VIAGEM";
  baixadoEm?: Date | null;
  motivoBaixa?: "VENDA" | "TROCA" | null;
  substituido?: boolean;
  alocadoPorId: string;
  identificador: string;
}): Promise<void> {
  const cargaId = `${PREFIX}carga-${input.sufixo}`;
  const codCli = input.codCli ?? COD_CLI;
  const numPed = input.numPed ?? NUM_PED_ABERTURA;
  await prisma.cargas.create({
    data: {
      id: cargaId,
      codCar: input.codCar,
      destino: CLIENTE,
      pesoMax: 1000,
      custoMin: 0,
      situacao: "FECHADA",
      closedAt: new Date("2026-10-01T12:00:00.000Z"),
    },
  });
  await prisma.cargaPedidoIbc.create({
    data: {
      cargaId,
      numPed,
      codCli,
      cliente: CLIENTE,
      quantidadeEsperadaTotal: 1,
      quantidadeEsperadaVenda: 0,
      quantidadeEsperadaEmprestimo: 1,
    },
  });
  await prisma.cargasFechadas.create({
    data: { cargaId, pedidos: [{ numPed, codRep: input.codRep }] },
  });
  const substituto = input.substituido
    ? await prisma.ibc.create({
        data: {
          identificador: `${input.identificador}-novo`,
          aptidao: "APTO",
          custodia: "PATIO",
        },
      })
    : null;
  const ibc = await prisma.ibc.create({
    data: {
      identificador: input.identificador,
      aptidao: "APTO",
      custodia: input.custodia ?? "CLIENTE",
      baixadoEm: input.baixadoEm ?? null,
      motivoBaixa: input.motivoBaixa ?? null,
      convertedToContainerId: substituto?.id ?? null,
    },
  });
  await prisma.alocacaoIbc.create({
    data: {
      ibcId: ibc.id,
      cargaId,
      numPed,
      alocadoPorId: input.alocadoPorId,
      emprestimoIniciadoEm: input.ficouEm,
      encerradaEm: input.encerradaEm ?? null,
    },
  });
}

async function seedCarga(input: {
  sufixo: string;
  codCar: number;
  closedAt?: Date;
  id?: string;
  pedidos: readonly PedidoSeed[];
}): Promise<string> {
  const cargaId = input.id ?? `${PREFIX}carga-${input.sufixo}`;
  await prisma.cargas.create({
    data: {
      id: cargaId,
      codCar: input.codCar,
      destino: CLIENTE,
      pesoMax: 1000,
      custoMin: 0,
      situacao: "FECHADA",
      closedAt: input.closedAt ?? FECHADA_EM,
    },
  });
  const fotos = input.pedidos.filter((pedido) => pedido.naFoto !== false);
  if (fotos.length > 0) {
    await prisma.cargaPedidoIbc.createMany({
      data: fotos.map((pedido) => ({
        cargaId,
        numPed: pedido.numPed,
        codCli: pedido.codCli === undefined ? COD_CLI : pedido.codCli,
        cliente: pedido.cliente ?? CLIENTE,
        quantidadeEsperadaTotal: pedido.total,
        quantidadeEsperadaVenda: pedido.venda,
        quantidadeEsperadaEmprestimo: pedido.emprestimo,
        ibcInvalido: pedido.ibcInvalido ?? false,
      })),
    });
  }
  await prisma.cargasFechadas.create({
    data: {
      cargaId,
      pedidos: input.pedidos.map((pedido) => ({
        numPed: pedido.numPed,
        codRep: pedido.codRep,
      })),
    },
  });
  return cargaId;
}

async function executar(cargaId: string, codCar: number): Promise<{ inseridos: number }> {
  const eventId = randomUUID();
  eventIds.push(eventId);
  return gerar().execute({ eventId, cargaId, codCar });
}

describe("Alerta de pedido com abertura nasce na carga fechada", () => {
  before(async () => {
    assertTestDatabase();
    await ensureAlertaSchema();
    await cleanup();
  });

  afterEach(async () => {
    await cleanup();
  });

  after(async () => {
    await cleanup();
    await prisma.$disconnect();
    await prismaPadrao.$disconnect();
  });

  it("avisa o vendedor do pedido novo, o da abertura, cada gerente e cada admin", async () => {
    const vendasNovo = await criarUsuario({
      sufixo: "vendas-novo",
      role: Role.VENDAS,
      codRep: COD_REP_NOVO,
      name: "Vendas Novo",
    });
    const vendasAnterior = await criarUsuario({
      sufixo: "vendas-anterior",
      role: Role.VENDAS,
      codRep: COD_REP_ANTERIOR,
      name: "Vendas Anterior",
    });
    const vendasInativo = await criarUsuario({
      sufixo: "vendas-inativo",
      role: Role.VENDAS,
      codRep: COD_REP_NOVO,
      isActive: false,
      name: "Vendas Inativo",
    });
    const vendasOutro = await criarUsuario({
      sufixo: "vendas-outro",
      role: Role.VENDAS,
      codRep: COD_REP_OUTRO,
      name: "Vendas Outro",
    });
    const gerente1 = await criarUsuario({
      sufixo: "gerente-1",
      role: Role.GERENTE_DPTO,
      name: "Gerente Um",
    });
    const gerente2 = await criarUsuario({
      sufixo: "gerente-2",
      role: Role.GERENTE_DPTO,
      name: "Gerente Dois",
    });
    const admin1 = await criarUsuario({
      sufixo: "admin-1",
      role: Role.ADMIN,
      name: "Admin Um",
    });
    const admin2 = await criarUsuario({
      sufixo: "admin-2",
      role: Role.ADMIN,
      name: "Admin Dois",
    });
    const almox = await criarUsuario({
      sufixo: "almox",
      role: Role.ALMOX,
      name: "Almox",
    });
    const logistica = await criarUsuario({
      sufixo: "logistica",
      role: Role.LOGISTICA,
      name: "Logistica",
    });

    const cargaAnteriorId = `${PREFIX}carga-anterior`;
    const cargaId = `${PREFIX}carga-nova`;
    await prisma.cargas.create({
      data: {
        id: cargaAnteriorId,
        codCar: COD_CAR_ANTERIOR,
        destino: "Cliente Alfa",
        pesoMax: 1000,
        custoMin: 0,
        situacao: "FECHADA",
        closedAt: new Date("2026-10-01T12:00:00.000Z"),
      },
    });
    await prisma.cargaPedidoIbc.create({
      data: {
        cargaId: cargaAnteriorId,
        numPed: NUM_PED_ABERTURA,
        codCli: COD_CLI,
        cliente: CLIENTE,
        quantidadeEsperadaTotal: 1,
        quantidadeEsperadaVenda: 0,
        quantidadeEsperadaEmprestimo: 1,
      },
    });
    await prisma.cargasFechadas.create({
      data: {
        cargaId: cargaAnteriorId,
        pedidos: [{ numPed: NUM_PED_ABERTURA, codRep: COD_REP_ANTERIOR }],
      },
    });
    const ibc = await prisma.ibc.create({
      data: {
        identificador: `${PREFIX}HM00001`,
        aptidao: "APTO",
        custodia: "CLIENTE",
      },
    });
    await prisma.alocacaoIbc.create({
      data: {
        ibcId: ibc.id,
        cargaId: cargaAnteriorId,
        numPed: NUM_PED_ABERTURA,
        alocadoPorId: almox.id,
        emprestimoIniciadoEm: FICOU_EM,
      },
    });

    await prisma.cargas.create({
      data: {
        id: cargaId,
        codCar: COD_CAR,
        destino: "Cliente Alfa",
        pesoMax: 1000,
        custoMin: 0,
        situacao: "FECHADA",
        closedAt: FECHADA_EM,
      },
    });
    await prisma.cargaPedidoIbc.create({
      data: {
        cargaId,
        numPed: NUM_PED_NOVO,
        codCli: COD_CLI,
        cliente: CLIENTE,
        quantidadeEsperadaTotal: 1,
        quantidadeEsperadaVenda: 0,
        quantidadeEsperadaEmprestimo: 1,
      },
    });
    await prisma.cargasFechadas.create({
      data: {
        cargaId,
        pedidos: [{ numPed: NUM_PED_NOVO, codRep: COD_REP_NOVO, codCli: COD_CLI }],
      },
    });

    const saldosAntes = await contarSaldosDoCenario();
    const eventId = randomUUID();
    eventIds.push(eventId);
    const resultado = await gerar().execute({ eventId, cargaId, codCar: COD_CAR });

    assert.equal(resultado.inseridos, 1);
    const vistoPeloNovo = await listar().execute({ userId: vendasNovo.id });
    assert.equal(vistoPeloNovo.alertas.length, 1);
    assert.equal(vistoPeloNovo.alertas[0]?.codCar, COD_CAR);
    assert.equal(vistoPeloNovo.alertas[0]?.codCli, COD_CLI);
    assert.equal(vistoPeloNovo.alertas[0]?.cliente, CLIENTE);
    assert.equal(vistoPeloNovo.alertas[0]?.fechadaEm, FECHADA_EM.toISOString());
    assert.equal(vistoPeloNovo.alertas[0]?.texto, TEXTO);
    const alertaId = vistoPeloNovo.alertas[0]?.id;
    assert.equal(typeof alertaId, "string");

    for (const userId of [
      vendasInativo.id,
      vendasAnterior.id,
      gerente1.id,
      gerente2.id,
      admin1.id,
      admin2.id,
    ]) {
      const lista = await listar().execute({ userId });
      assert.deepEqual(
        lista.alertas.map((alerta) => alerta.id),
        [alertaId],
      );
      assert.equal(lista.alertas[0]?.texto, TEXTO);
    }

    for (const userId of [vendasOutro.id, almox.id, logistica.id]) {
      const lista = await listar().execute({ userId });
      assert.deepEqual(lista.alertas, []);
    }

    assert.equal(await contarSaldosDoCenario(), saldosAntes);
  });

  it("conta o pedido de venda incluso do mesmo jeito que o empréstimo", async () => {
    const vendasNovo = await criarUsuario({
      sufixo: "vendas-novo",
      role: Role.VENDAS,
      codRep: COD_REP_NOVO,
      name: "Vendas Novo",
    });
    const almox = await criarUsuario({
      sufixo: "almox",
      role: Role.ALMOX,
      name: "Almox",
    });
    const cargaAnteriorId = `${PREFIX}carga-anterior`;
    await prisma.cargas.create({
      data: {
        id: cargaAnteriorId,
        codCar: COD_CAR_ANTERIOR,
        destino: "Cliente Alfa",
        pesoMax: 1000,
        custoMin: 0,
        situacao: "FECHADA",
        closedAt: new Date("2026-10-01T12:00:00.000Z"),
      },
    });
    await prisma.cargaPedidoIbc.create({
      data: {
        cargaId: cargaAnteriorId,
        numPed: NUM_PED_ABERTURA,
        codCli: COD_CLI,
        cliente: CLIENTE,
        quantidadeEsperadaTotal: 1,
        quantidadeEsperadaVenda: 1,
        quantidadeEsperadaEmprestimo: 0,
      },
    });
    await prisma.cargasFechadas.create({
      data: {
        cargaId: cargaAnteriorId,
        pedidos: [{ numPed: NUM_PED_ABERTURA, codRep: COD_REP_ANTERIOR }],
      },
    });
    const ibc = await prisma.ibc.create({
      data: { identificador: `${PREFIX}HM00002`, aptidao: "APTO", custodia: "CLIENTE" },
    });
    await prisma.alocacaoIbc.create({
      data: {
        ibcId: ibc.id,
        cargaId: cargaAnteriorId,
        numPed: NUM_PED_ABERTURA,
        alocadoPorId: almox.id,
        emprestimoIniciadoEm: FICOU_EM,
      },
    });

    const cargaId = `${PREFIX}carga-venda`;
    await prisma.cargas.create({
      data: {
        id: cargaId,
        codCar: COD_CAR_VENDA,
        destino: "Cliente Alfa",
        pesoMax: 1000,
        custoMin: 0,
        situacao: "FECHADA",
        closedAt: FECHADA_EM,
      },
    });
    await prisma.cargaPedidoIbc.create({
      data: {
        cargaId,
        numPed: "8101",
        codCli: COD_CLI,
        cliente: CLIENTE,
        quantidadeEsperadaTotal: 1,
        quantidadeEsperadaVenda: 1,
        quantidadeEsperadaEmprestimo: 0,
      },
    });
    await prisma.cargasFechadas.create({
      data: {
        cargaId,
        pedidos: [{ numPed: "8101", codRep: COD_REP_NOVO }],
      },
    });

    const eventId = randomUUID();
    eventIds.push(eventId);
    const resultado = await gerar().execute({ eventId, cargaId, codCar: COD_CAR_VENDA });
    const lista = await listar().execute({ userId: vendasNovo.id });

    assert.equal(resultado.inseridos, 1);
    assert.equal(
      lista.alertas[0]?.texto,
      [
        "Cliente Alfa (C114A) já tinha abertura quando a carga 11411402 fechou.",
        "Pedidos novos: 8101 (representante 41).",
        "Aberturas anteriores: representante 77: 1 container.",
      ].join("\n"),
    );
  });

  it("não cria alerta para pedido inválido, pedido que não é container, cliente sem abertura ou container só em viagem", async () => {
    const admin = await criarUsuario({ sufixo: "admin-1", role: Role.ADMIN, name: "Admin" });
    const almox = await criarUsuario({ sufixo: "almox", role: Role.ALMOX, name: "Almox" });
    await seedAbertura({
      sufixo: "anterior-invalido",
      codCar: 11411410,
      codRep: COD_REP_ANTERIOR,
      ficouEm: FICOU_EM,
      alocadoPorId: almox.id,
      identificador: `${PREFIX}HM00010`,
    });
    const invalida = await seedCarga({
      sufixo: "invalida",
      codCar: 11411411,
      pedidos: [
        {
          numPed: "8201",
          total: 0,
          venda: 0,
          emprestimo: 0,
          ibcInvalido: true,
          codRep: COD_REP_NOVO,
        },
        { numPed: "8202", total: 0, venda: 0, emprestimo: 0, codRep: COD_REP_NOVO, naFoto: false },
      ],
    });
    const semAbertura = await seedCarga({
      sufixo: "sem-abertura",
      codCar: 11411412,
      pedidos: [
        {
          numPed: "8203",
          codCli: "C114B",
          total: 1,
          venda: 0,
          emprestimo: 1,
          codRep: COD_REP_NOVO,
        },
      ],
    });
    await seedAbertura({
      sufixo: "em-viagem",
      codCar: 11411413,
      codCli: "C114C",
      codRep: COD_REP_ANTERIOR,
      ficouEm: null,
      custodia: "EM_VIAGEM",
      alocadoPorId: almox.id,
      identificador: `${PREFIX}HM00011`,
    });
    const soViagem = await seedCarga({
      sufixo: "so-viagem",
      codCar: 11411414,
      pedidos: [
        {
          numPed: "8204",
          codCli: "C114C",
          total: 1,
          venda: 0,
          emprestimo: 1,
          codRep: COD_REP_NOVO,
        },
      ],
    });

    assert.equal((await executar(invalida, 11411411)).inseridos, 0);
    assert.equal((await executar(semAbertura, 11411412)).inseridos, 0);
    assert.equal((await executar(soViagem, 11411414)).inseridos, 0);
    assert.deepEqual((await listar().execute({ userId: admin.id })).alertas, []);
  });

  it("junta dois pedidos do mesmo cliente num alerta e conta o misto", async () => {
    const vendasNovo = await criarUsuario({
      sufixo: "vendas-novo",
      role: Role.VENDAS,
      codRep: COD_REP_NOVO,
      name: "Vendas Novo",
    });
    const vendasAnterior = await criarUsuario({
      sufixo: "vendas-anterior",
      role: Role.VENDAS,
      codRep: COD_REP_ANTERIOR,
      name: "Vendas Anterior",
    });
    const almox = await criarUsuario({ sufixo: "almox", role: Role.ALMOX, name: "Almox" });
    await seedAbertura({
      sufixo: "anterior-a",
      codCar: 11411420,
      numPed: "7101",
      codRep: COD_REP_ANTERIOR,
      ficouEm: FICOU_EM,
      alocadoPorId: almox.id,
      identificador: `${PREFIX}HM00020`,
    });
    await seedAbertura({
      sufixo: "anterior-b",
      codCar: 11411421,
      numPed: "7102",
      codRep: COD_REP_ANTERIOR,
      ficouEm: new Date("2026-11-02T15:00:00.000Z"),
      alocadoPorId: almox.id,
      identificador: `${PREFIX}HM00021`,
    });
    const cargaId = await seedCarga({
      sufixo: "dois",
      codCar: 11411422,
      pedidos: [
        { numPed: "8302", total: 2, venda: 1, emprestimo: 1, codRep: COD_REP_ANTERIOR },
        { numPed: "8301", total: 1, venda: 0, emprestimo: 1, codRep: COD_REP_NOVO },
      ],
    });

    const resultado = await executar(cargaId, 11411422);
    const doNovo = await listar().execute({ userId: vendasNovo.id });
    const doAnterior = await listar().execute({ userId: vendasAnterior.id });

    assert.equal(resultado.inseridos, 1);
    assert.equal(doNovo.alertas.length, 1);
    assert.deepEqual(
      doAnterior.alertas.map((alerta) => alerta.id),
      [doNovo.alertas[0]?.id],
    );
    assert.equal(
      doNovo.alertas[0]?.texto,
      [
        "Cliente Alfa (C114A) já tinha abertura quando a carga 11411422 fechou.",
        "Pedidos novos: 8301 (representante 41); 8302 (representante 77).",
        "Aberturas anteriores: representante 77: 2 containers.",
      ].join("\n"),
    );
  });

  it("ignora abertura já encerrada e mantém o texto se o container volta depois", async () => {
    const admin = await criarUsuario({ sufixo: "admin-1", role: Role.ADMIN, name: "Admin" });
    const almox = await criarUsuario({ sufixo: "almox", role: Role.ALMOX, name: "Almox" });
    await seedAbertura({
      sufixo: "encerrada-antes",
      codCar: 11411430,
      codCli: "C114D",
      codRep: COD_REP_ANTERIOR,
      ficouEm: FICOU_EM,
      encerradaEm: new Date("2026-11-20T15:00:00.000Z"),
      alocadoPorId: almox.id,
      identificador: `${PREFIX}HM00030`,
    });
    const soEncerrada = await seedCarga({
      sufixo: "so-encerrada",
      codCar: 11411431,
      pedidos: [
        { numPed: "8401", codCli: "C114D", total: 1, venda: 0, emprestimo: 1, codRep: COD_REP_NOVO },
      ],
    });
    assert.equal((await executar(soEncerrada, 11411431)).inseridos, 0);

    await seedAbertura({
      sufixo: "volta-depois",
      codCar: 11411432,
      codRep: COD_REP_ANTERIOR,
      ficouEm: FICOU_EM,
      alocadoPorId: almox.id,
      identificador: `${PREFIX}HM00031`,
    });
    const cargaId = await seedCarga({
      sufixo: "volta-depois-nova",
      codCar: 11411433,
      pedidos: [{ numPed: "8402", total: 1, venda: 0, emprestimo: 1, codRep: COD_REP_NOVO }],
    });
    assert.equal((await executar(cargaId, 11411433)).inseridos, 1);
    const texto = (await listar().execute({ userId: admin.id })).alertas[0]?.texto;
    await prisma.alocacaoIbc.updateMany({
      where: { ibc: { identificador: `${PREFIX}HM00031` } },
      data: { encerradaEm: new Date("2026-12-02T15:00:00.000Z") },
    });
    const deNovo = await listar().execute({ userId: admin.id });
    assert.equal(deNovo.alertas.length, 1);
    assert.equal(deNovo.alertas[0]?.texto, texto);
    assert.equal(
      texto,
      [
        "Cliente Alfa (C114A) já tinha abertura quando a carga 11411433 fechou.",
        "Pedidos novos: 8402 (representante 41).",
        "Aberturas anteriores: representante 77: 1 container.",
      ].join("\n"),
    );
  });

  it("não conta baixado, substituído, venda com instante, nem quem voltou no fechamento", async () => {
    const admin = await criarUsuario({ sufixo: "admin-1", role: Role.ADMIN, name: "Admin" });
    const almox = await criarUsuario({ sufixo: "almox", role: Role.ALMOX, name: "Almox" });
    const base = {
      codRep: COD_REP_ANTERIOR,
      ficouEm: FICOU_EM,
      alocadoPorId: almox.id,
    };

    await seedAbertura({
      ...base,
      sufixo: "baixado",
      codCar: 11411440,
      codCli: "C114E",
      baixadoEm: new Date("2026-11-15T15:00:00.000Z"),
      identificador: `${PREFIX}HM00040`,
    });
    const soBaixado = await seedCarga({
      sufixo: "so-baixado",
      codCar: 11411441,
      pedidos: [
        { numPed: "8501", codCli: "C114E", total: 1, venda: 0, emprestimo: 1, codRep: COD_REP_NOVO },
      ],
    });
    assert.equal((await executar(soBaixado, 11411441)).inseridos, 0);

    await seedAbertura({
      ...base,
      sufixo: "substituido",
      codCar: 11411442,
      codCli: "C114F",
      substituido: true,
      identificador: `${PREFIX}HM00041`,
    });
    const soSubstituido = await seedCarga({
      sufixo: "so-substituido",
      codCar: 11411443,
      pedidos: [
        { numPed: "8502", codCli: "C114F", total: 1, venda: 0, emprestimo: 1, codRep: COD_REP_NOVO },
      ],
    });
    assert.equal((await executar(soSubstituido, 11411443)).inseridos, 0);

    await seedAbertura({
      ...base,
      sufixo: "voltou-junto",
      codCar: 11411444,
      codCli: "C114G",
      encerradaEm: FECHADA_EM,
      identificador: `${PREFIX}HM00042`,
    });
    const voltouNoFechamento = await seedCarga({
      sufixo: "voltou-junto-nova",
      codCar: 11411445,
      pedidos: [
        { numPed: "8503", codCli: "C114G", total: 1, venda: 0, emprestimo: 1, codRep: COD_REP_NOVO },
      ],
    });
    assert.equal((await executar(voltouNoFechamento, 11411445)).inseridos, 0);

    await seedAbertura({
      ...base,
      sufixo: "venda-com-instante",
      codCar: 11411446,
      codCli: "C114H",
      motivoBaixa: "VENDA",
      identificador: `${PREFIX}HM00043`,
    });
    const venda = await seedCarga({
      sufixo: "venda-com-instante-nova",
      codCar: 11411447,
      pedidos: [
        { numPed: "8504", codCli: "C114H", total: 1, venda: 0, emprestimo: 1, codRep: COD_REP_NOVO },
      ],
    });
    assert.equal((await executar(venda, 11411447)).inseridos, 0);

    await seedAbertura({
      ...base,
      sufixo: "misto-valida",
      codCar: 11411448,
      codCli: "C114I",
      numPed: "7002",
      identificador: `${PREFIX}HM00044`,
    });
    await seedAbertura({
      ...base,
      sufixo: "misto-baixado",
      codCar: 11411449,
      codCli: "C114I",
      numPed: "7003",
      baixadoEm: new Date("2026-11-15T15:00:00.000Z"),
      identificador: `${PREFIX}HM00045`,
    });
    const misto = await seedCarga({
      sufixo: "misto-nova",
      codCar: 11411450,
      pedidos: [
        { numPed: "8505", codCli: "C114I", total: 1, venda: 0, emprestimo: 1, codRep: COD_REP_NOVO },
      ],
    });
    assert.equal((await executar(misto, 11411450)).inseridos, 1);
    assert.equal(
      (await listar().execute({ userId: admin.id })).alertas[0]?.texto,
      [
        "Cliente Alfa (C114I) já tinha abertura quando a carga 11411450 fechou.",
        "Pedidos novos: 8505 (representante 41).",
        "Aberturas anteriores: representante 77: 1 container.",
      ].join("\n"),
    );

    await seedAbertura({
      ...base,
      sufixo: "voltou-depois",
      codCar: 11411451,
      codCli: "C114J",
      encerradaEm: new Date("2026-12-02T15:00:00.000Z"),
      identificador: `${PREFIX}HM00046`,
    });
    const voltouDepois = await seedCarga({
      sufixo: "voltou-depois-nova",
      codCar: 11411452,
      pedidos: [
        { numPed: "8506", codCli: "C114J", total: 1, venda: 0, emprestimo: 1, codRep: COD_REP_NOVO },
      ],
    });
    assert.equal((await executar(voltouDepois, 11411452)).inseridos, 1);
    const texto = (await listar().execute({ userId: admin.id })).alertas.find((alerta) =>
      alerta.texto.includes("11411452"),
    )?.texto;
    await prisma.alocacaoIbc.updateMany({
      where: { ibc: { identificador: `${PREFIX}HM00046` } },
      data: { encerradaEm: new Date("2026-12-10T15:00:00.000Z") },
    });
    const deNovo = (await listar().execute({ userId: admin.id })).alertas.find((alerta) =>
      alerta.texto.includes("11411452"),
    );
    assert.equal(deNovo?.texto, texto);
    assert.equal(
      texto,
      [
        "Cliente Alfa (C114J) já tinha abertura quando a carga 11411452 fechou.",
        "Pedidos novos: 8506 (representante 41).",
        "Aberturas anteriores: representante 77: 1 container.",
      ].join("\n"),
    );
    assert.deepEqual((await listar().execute({ userId: admin.id })).alertas.map((alerta) => alerta.codCar).sort(), [
      11411450,
      11411452,
    ]);
  });

  it("avisa a abertura anterior, o gerente e o admin quando o pedido novo não tem codRep", async () => {
    const vendasNovo = await criarUsuario({
      sufixo: "vendas-novo",
      role: Role.VENDAS,
      codRep: COD_REP_NOVO,
      name: "Vendas Novo",
    });
    const vendasAnterior = await criarUsuario({
      sufixo: "vendas-anterior",
      role: Role.VENDAS,
      codRep: COD_REP_ANTERIOR,
      name: "Vendas Anterior",
    });
    const gerente = await criarUsuario({
      sufixo: "gerente-1",
      role: Role.GERENTE_DPTO,
      name: "Gerente",
    });
    const admin = await criarUsuario({ sufixo: "admin-1", role: Role.ADMIN, name: "Admin" });
    const almox = await criarUsuario({ sufixo: "almox", role: Role.ALMOX, name: "Almox" });
    await seedAbertura({
      sufixo: "anterior-sem-rep",
      codCar: 11411440,
      codRep: COD_REP_ANTERIOR,
      ficouEm: FICOU_EM,
      alocadoPorId: almox.id,
      identificador: `${PREFIX}HM00040`,
    });
    const cargaId = await seedCarga({
      sufixo: "sem-rep",
      codCar: 11411441,
      pedidos: [{ numPed: "8501", total: 1, venda: 0, emprestimo: 1, codRep: null }],
    });

    assert.equal((await executar(cargaId, 11411441)).inseridos, 1);
    const texto = [
      "Cliente Alfa (C114A) já tinha abertura quando a carga 11411441 fechou.",
      "Pedidos novos: 8501 (sem representante).",
      "Aberturas anteriores: representante 77: 1 container.",
    ].join("\n");
    for (const userId of [vendasAnterior.id, gerente.id, admin.id]) {
      const lista = await listar().execute({ userId });
      assert.equal(lista.alertas.length, 1);
      assert.equal(lista.alertas[0]?.texto, texto);
    }
    assert.deepEqual((await listar().execute({ userId: vendasNovo.id })).alertas, []);
  });

  it("não duplica no replay, cria outro na carga seguinte e não entrega a quem chegou depois", async () => {
    const admin = await criarUsuario({ sufixo: "admin-1", role: Role.ADMIN, name: "Admin" });
    const almox = await criarUsuario({ sufixo: "almox", role: Role.ALMOX, name: "Almox" });
    await seedAbertura({
      sufixo: "anterior-replay",
      codCar: 11411450,
      codRep: COD_REP_ANTERIOR,
      ficouEm: FICOU_EM,
      alocadoPorId: almox.id,
      identificador: `${PREFIX}HM00050`,
    });
    const primeira = await seedCarga({
      sufixo: "replay",
      codCar: 11411451,
      closedAt: new Date("2026-12-01T15:00:00.000Z"),
      pedidos: [{ numPed: "8601", total: 1, venda: 0, emprestimo: 1, codRep: COD_REP_NOVO }],
    });
    const eventId = randomUUID();
    eventIds.push(eventId);
    const gerarAlertas = gerar();
    assert.equal(
      (await gerarAlertas.execute({ eventId, cargaId: primeira, codCar: 11411451 })).inseridos,
      1,
    );
    assert.equal(
      (await gerarAlertas.execute({ eventId, cargaId: primeira, codCar: 11411451 })).inseridos,
      0,
    );

    const adminNovo = await criarUsuario({ sufixo: "admin-novo", role: Role.ADMIN, name: "Admin Novo" });
    assert.deepEqual((await listar().execute({ userId: adminNovo.id })).alertas, []);

    const segunda = await seedCarga({
      sufixo: "seguinte",
      codCar: 11411452,
      closedAt: new Date("2026-12-03T15:00:00.000Z"),
      pedidos: [{ numPed: "8602", total: 1, venda: 0, emprestimo: 1, codRep: COD_REP_NOVO }],
    });
    assert.equal((await executar(segunda, 11411452)).inseridos, 1);
    const lista = await listar().execute({ userId: admin.id });
    assert.deepEqual(
      lista.alertas.map((alerta) => alerta.codCar),
      [11411452, 11411451],
    );
    const saldos = await contarSaldosDoCenario();
    assert.equal(saldos, 0);
  });

  it("dispensar some só a cópia de quem pediu e repetir não falha", async () => {
    const vendasNovo = await criarUsuario({
      sufixo: "vendas-novo",
      role: Role.VENDAS,
      codRep: COD_REP_NOVO,
      name: "Vendas Novo",
    });
    const vendasAnterior = await criarUsuario({
      sufixo: "vendas-anterior",
      role: Role.VENDAS,
      codRep: COD_REP_ANTERIOR,
      name: "Vendas Anterior",
    });
    const almox = await criarUsuario({ sufixo: "almox", role: Role.ALMOX, name: "Almox" });
    await seedAbertura({
      sufixo: "anterior-dispensa",
      codCar: 11411460,
      codRep: COD_REP_ANTERIOR,
      ficouEm: FICOU_EM,
      alocadoPorId: almox.id,
      identificador: `${PREFIX}HM00060`,
    });
    const cargaId = await seedCarga({
      sufixo: "dispensa",
      codCar: 11411461,
      pedidos: [{ numPed: "8701", total: 1, venda: 0, emprestimo: 1, codRep: COD_REP_NOVO }],
    });
    assert.equal((await executar(cargaId, 11411461)).inseridos, 1);
    const alertaId = (await listar().execute({ userId: vendasNovo.id })).alertas[0]?.id;
    assert.equal(typeof alertaId, "string");

    const primeira = await dispensar().execute({ alertaId: alertaId ?? "", userId: vendasNovo.id });
    assert.equal(typeof primeira.dispensadoEm, "string");
    assert.deepEqual((await listar().execute({ userId: vendasNovo.id })).alertas, []);
    assert.equal((await listar().execute({ userId: vendasAnterior.id })).alertas.length, 1);

    const segunda = await dispensar().execute({ alertaId: alertaId ?? "", userId: vendasNovo.id });
    assert.equal(segunda.dispensadoEm, primeira.dispensadoEm);
    assert.deepEqual((await listar().execute({ userId: vendasNovo.id })).alertas, []);

    await assert.rejects(
      () => dispensar().execute({ alertaId: alertaId ?? "", userId: almox.id }),
      (error: unknown) => {
        assert.ok(error instanceof AppError);
        assert.equal(error.statusCode, 404);
        assert.equal(error.code, "IBC_ALERTA_PEDIDO_ABERTURA_NAO_ENCONTRADO");
        return true;
      },
    );
  });

  it("reprocessar o mesmo evento na fila do alerta não cria um segundo", async () => {
    const vendasNovo = await criarUsuario({
      sufixo: "vendas-novo",
      role: Role.VENDAS,
      codRep: COD_REP_NOVO,
      name: "Vendas Novo",
    });
    const almox = await criarUsuario({ sufixo: "almox", role: Role.ALMOX, name: "Almox" });
    await seedAbertura({
      sufixo: "anterior-fila",
      codCar: 11411470,
      codRep: COD_REP_ANTERIOR,
      ficouEm: FICOU_EM,
      alocadoPorId: almox.id,
      identificador: `${PREFIX}HM00070`,
    });
    const cargaId = randomUUID();
    await seedCarga({
      id: cargaId,
      sufixo: "fila",
      codCar: 11411471,
      pedidos: [{ numPed: "8801", total: 1, venda: 0, emprestimo: 1, codRep: COD_REP_NOVO }],
    });
    const eventId = randomUUID();
    eventIds.push(eventId);
    const evento = {
      eventId,
      eventType: "CARGA_FECHADA" as const,
      occurredAt: FECHADA_EM.toISOString(),
      payload: { cargaId, codCar: 11411471 },
    };
    const broker = criarBroker();
    const consumer = new AlertaPedidoAberturaConsumer(
      broker,
      gerar(),
      "workapool.ibc.alerta-pedido-abertura",
    );

    await consumer.start();
    assert.equal(broker.fila, "workapool.ibc.alerta-pedido-abertura");
    assert.equal(broker.routingKey, "carga.fechada");
    await broker.handler?.(evento);
    await broker.handler?.(evento);

    const lista = await listar().execute({ userId: vendasNovo.id });
    assert.equal(lista.alertas.length, 1);
    assert.equal(lista.alertas[0]?.codCar, 11411471);
  });
});

function criarBroker(): EventBroker & {
  fila?: string;
  routingKey?: string;
  handler?: EventHandler;
} {
  const captura: { fila?: string; routingKey?: string; handler?: EventHandler } = {};
  return {
    publish: async () => undefined,
    consume: async (fila, handler, routingKey) => {
      captura.fila = fila;
      captura.routingKey = routingKey;
      captura.handler = handler;
    },
    close: async () => undefined,
    get fila() {
      return captura.fila;
    },
    get routingKey() {
      return captura.routingKey;
    },
    get handler() {
      return captura.handler;
    },
  };
}
