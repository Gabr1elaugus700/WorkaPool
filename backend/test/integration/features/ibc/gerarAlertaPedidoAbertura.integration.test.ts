import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { PrismaClient, Role } from "@prisma/client";
import { AlertaPedidoAberturaRepository } from "../../../../src/features/ibc/repositories/AlertaPedidoAberturaRepository";
import { GerarAlertasPedidoAberturaUseCase } from "../../../../src/features/ibc/useCases/GerarAlertasPedidoAbertura.use-case";
import { ListarAlertasPedidoAberturaUseCase } from "../../../../src/features/ibc/useCases/ListarAlertasPedidoAbertura.use-case";
import prismaPadrao from "../../../../src/config/prisma";
import { ensureIbcCadastroSchema } from "../../../helpers/ensureIbcCadastroSchema";
import { ensureProcessedEventSchema } from "../../../helpers/ensureProcessedEventSchema";

const PREFIX = "test-alerta-114-";
const COD_CAR = 11411401;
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
  await prisma.alertaPedidoAberturaCopia.deleteMany({
    where: { alerta: { codCli: COD_CLI } },
  });
  await prisma.alertaPedidoAbertura.deleteMany({ where: { codCli: COD_CLI } });
  if (eventIds.length > 0) {
    await prisma.processedEvent.deleteMany({
      where: { eventId: { in: eventIds.splice(0) } },
    });
  }
  await prisma.alocacaoIbc.deleteMany({ where: { cargaId: { startsWith: PREFIX } } });
  await prisma.cargaPedidoIbc.deleteMany({ where: { cargaId: { startsWith: PREFIX } } });
  await prisma.cargasFechadas.deleteMany({ where: { cargaId: { startsWith: PREFIX } } });
  await prisma.ibc.deleteMany({ where: { identificador: { startsWith: PREFIX } } });
  await prisma.cargas.deleteMany({
    where: {
      OR: [
        { id: { startsWith: PREFIX } },
        { codCar: { in: [COD_CAR, COD_CAR_ANTERIOR] } },
      ],
    },
  });
  await prisma.user.deleteMany({ where: { user: { startsWith: PREFIX } } });
}

function gerar(): GerarAlertasPedidoAberturaUseCase {
  return new GerarAlertasPedidoAberturaUseCase(new AlertaPedidoAberturaRepository(prisma));
}

function listar(): ListarAlertasPedidoAberturaUseCase {
  return new ListarAlertasPedidoAberturaUseCase(new AlertaPedidoAberturaRepository(prisma));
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
    where: { OR: [{ codCar: { in: [COD_CAR, COD_CAR_ANTERIOR] } }, { codCli: COD_CLI }] },
  });
}

describe("Alerta de pedido com abertura nasce na carga fechada", () => {
  before(async () => {
    assertTestDatabase();
    await ensureAlertaSchema();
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

    for (const userId of [vendasAnterior.id, gerente1.id, gerente2.id, admin1.id, admin2.id]) {
      const lista = await listar().execute({ userId });
      assert.deepEqual(
        lista.alertas.map((alerta) => alerta.id),
        [alertaId],
      );
      assert.equal(lista.alertas[0]?.texto, TEXTO);
    }

    for (const userId of [vendasInativo.id, vendasOutro.id, almox.id, logistica.id]) {
      const lista = await listar().execute({ userId });
      assert.deepEqual(lista.alertas, []);
    }

    assert.equal(await contarSaldosDoCenario(), saldosAntes);
  });
});
