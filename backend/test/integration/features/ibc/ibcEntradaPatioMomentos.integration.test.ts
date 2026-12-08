import assert from "node:assert/strict";
import { after, afterEach, before, describe, it } from "node:test";
import request from "supertest";
import express, { Express } from "express";
import jwt from "jsonwebtoken";
import { PrismaClient, Role } from "@prisma/client";
import ibcRoutes from "../../../../src/features/ibc/http/routes/IbcRoute";
import { ensureIbcInspecaoSchema } from "../../../helpers/ensureIbcInspecaoSchema";

const FIXTURE_PREFIX = "test-ibc-356-";
const JWT_SECRET = process.env.JWT_SECRET || "dev_secret";

const prisma = new PrismaClient();

function assertTestDatabase(): void {
  const databaseUrl = new URL(process.env.DATABASE_URL ?? "");
  if (databaseUrl.pathname !== "/workapool_test") {
    throw new Error(`Integration tests require workapool_test, received ${databaseUrl.pathname}`);
  }
}

function createTestApp(): Express {
  const app = express();
  app.use(express.json());
  app.use("/api/ibc", ibcRoutes);
  return app;
}

function bearer(userId: string): string {
  return `Bearer ${jwt.sign({ id: userId, role: Role.ALMOX }, JWT_SECRET)}`;
}

async function cleanupFixtures(): Promise<void> {
  const ibcFilter = { ibc: { identificador: { startsWith: FIXTURE_PREFIX } } };
  await prisma.ibcInspecaoResposta.deleteMany({ where: { inspecao: ibcFilter } });
  await prisma.ibcInspecao.deleteMany({ where: ibcFilter });
  await prisma.entradaPatioIbc.deleteMany({ where: ibcFilter });
  await prisma.ibcChecklistVinculo.deleteMany({ where: ibcFilter });
  await prisma.ibc.deleteMany({ where: { identificador: { startsWith: FIXTURE_PREFIX } } });
  await prisma.checklistModeloItem.deleteMany({
    where: { checklistModelo: { nome: { startsWith: FIXTURE_PREFIX } } },
  });
  await prisma.checklistModelo.deleteMany({ where: { nome: { startsWith: FIXTURE_PREFIX } } });
  await prisma.checklistItem.deleteMany({ where: { descricao: { startsWith: FIXTURE_PREFIX } } });
  await prisma.user.deleteMany({ where: { user: { startsWith: FIXTURE_PREFIX } } });
}

type ChecklistFixture = {
  id: string;
  criticoId: string;
  comumId: string;
};

async function createChecklist(
  nome: string,
  momentos: Array<"ENTRADA_PATIO" | "SAIDA_VIAGEM" | "CADASTRO" | "CONVERSAO">,
): Promise<ChecklistFixture> {
  const critico = await prisma.checklistItem.create({
    data: { descricao: `${FIXTURE_PREFIX}${nome} crítico`, critico: true },
  });
  const comum = await prisma.checklistItem.create({
    data: { descricao: `${FIXTURE_PREFIX}${nome} comum`, critico: false },
  });
  const checklist = await prisma.checklistModelo.create({
    data: {
      nome: `${FIXTURE_PREFIX}${nome}`,
      tipo: "IBC",
      notaMinimaCritico: 7,
      mediaMinima: 6,
      momentos,
      itens: {
        create: [
          { checklistItemId: critico.id, ordem: 0 },
          { checklistItemId: comum.id, ordem: 1 },
        ],
      },
    },
  });
  return { id: checklist.id, criticoId: critico.id, comumId: comum.id };
}

describe("Entrada no pátio cobra só checklists de entrada (#358)", () => {
  let app: Express;
  let anaId: string;

  before(async () => {
    assertTestDatabase();
    await ensureIbcInspecaoSchema(prisma);
    await cleanupFixtures();
    app = createTestApp();
    const ana = await prisma.user.create({
      data: { user: `${FIXTURE_PREFIX}ana`, password: "hashed", role: Role.ALMOX, name: "Ana Almox" },
    });
    anaId = ana.id;
  });

  afterEach(async () => {
    await prisma.ibcInspecaoResposta.deleteMany({
      where: { inspecao: { ibc: { identificador: { startsWith: FIXTURE_PREFIX } } } },
    });
    await prisma.ibcInspecao.deleteMany({ where: { ibc: { identificador: { startsWith: FIXTURE_PREFIX } } } });
    await prisma.entradaPatioIbc.deleteMany({ where: { ibc: { identificador: { startsWith: FIXTURE_PREFIX } } } });
    await prisma.ibcChecklistVinculo.deleteMany({ where: { ibc: { identificador: { startsWith: FIXTURE_PREFIX } } } });
    await prisma.ibc.deleteMany({ where: { identificador: { startsWith: FIXTURE_PREFIX } } });
    await prisma.checklistModeloItem.deleteMany({
      where: { checklistModelo: { nome: { startsWith: FIXTURE_PREFIX } } },
    });
    await prisma.checklistModelo.deleteMany({ where: { nome: { startsWith: FIXTURE_PREFIX } } });
    await prisma.checklistItem.deleteMany({ where: { descricao: { startsWith: FIXTURE_PREFIX } } });
  });

  after(async () => {
    await cleanupFixtures();
    await prisma.$disconnect();
  });

  async function ibcEmViagem(identificador: string) {
    return prisma.ibc.create({
      data: { identificador: `${FIXTURE_PREFIX}${identificador}`, aptidao: "APTO", custodia: "EM_VIAGEM" },
    });
  }

  async function vincular(ibcId: string, checklistModeloId: string) {
    await prisma.ibcChecklistVinculo.create({
      data: { ibcId, checklistModeloId, vinculadoPorId: anaId },
    });
  }

  function auth(path: string) {
    return request(app).post(path).set("Authorization", bearer(anaId));
  }

  async function abrir(ibcId: string) {
    const response = await auth(`/api/ibc/${ibcId}/entrada-patio`).send({ origem: "RETORNO" });
    assert.equal(response.status, 201, JSON.stringify(response.body));
  }

  function inspecionar(ibcId: string, checklist: ChecklistFixture, notaCritico: number) {
    return auth(`/api/ibc/${ibcId}/inspecoes`).send({
      checklistModeloId: checklist.id,
      respostas: [
        { checklistItemId: checklist.criticoId, nota: notaCritico },
        { checklistItemId: checklist.comumId, nota: 9 },
      ],
    });
  }

  async function filaDe(identificador: string) {
    const listed = await request(app)
      .get("/api/ibc/entradas-patio")
      .set("Authorization", bearer(anaId));
    assert.equal(listed.status, 200);
    const item = listed.body.find(
      (entrada: { identificador: string }) => entrada.identificador === `${FIXTURE_PREFIX}${identificador}`,
    );
    assert.ok(item, "entrada pendente na fila");
    return item as {
      checklists: Array<{ checklistModeloId: string; nome: string; inspecionada: boolean }>;
    };
  }

  it("lista e conclui só o checklist de entrada, ignorando avulso reprovado", async () => {
    const ibc = await ibcEmViagem("H001");
    const entrada = await createChecklist("Entrada", ["ENTRADA_PATIO", "SAIDA_VIAGEM"]);
    const avulso = await createChecklist("Avulso", []);
    const saida = await createChecklist("Saída", ["SAIDA_VIAGEM"]);
    await vincular(ibc.id, entrada.id);
    await vincular(ibc.id, avulso.id);
    await vincular(ibc.id, saida.id);
    await abrir(ibc.id);

    const pendente = await filaDe("H001");
    assert.deepEqual(
      pendente.checklists.map((checklist) => checklist.checklistModeloId),
      [entrada.id],
    );
    assert.equal(pendente.checklists[0]?.inspecionada, false);

    const bloqueado = await auth(`/api/ibc/${ibc.id}/entrada-patio/concluir`);
    assert.equal(bloqueado.status, 422);
    assert.equal(bloqueado.body.code, "IBC_ENTRADA_INSPECAO_PENDENTE");
    assert.deepEqual(
      bloqueado.body.details.faltantes.map((item: { checklistModeloId: string }) => item.checklistModeloId),
      [entrada.id],
    );

    const reprovaAvulso = await inspecionar(ibc.id, avulso, 0);
    assert.equal(reprovaAvulso.status, 201, JSON.stringify(reprovaAvulso.body));
    const aprovaEntrada = await inspecionar(ibc.id, entrada, 8);
    assert.equal(aprovaEntrada.status, 201, JSON.stringify(aprovaEntrada.body));

    const fila = await filaDe("H001");
    assert.equal(fila.checklists[0]?.inspecionada, true);

    const concluida = await auth(`/api/ibc/${ibc.id}/entrada-patio/concluir`);
    assert.equal(concluida.status, 200, JSON.stringify(concluida.body));
    assert.equal(concluida.body.aptidao, "APTO");
    assert.equal(concluida.body.motivoInaptidao, null);
    assert.equal(concluida.body.custodia, "PATIO");
  });

  it("recusa concluir quando nenhum vínculo ativo é de entrada", async () => {
    const ibc = await ibcEmViagem("H002");
    const avulso = await createChecklist("Só avulso", []);
    await vincular(ibc.id, avulso.id);
    await abrir(ibc.id);

    const pendente = await filaDe("H002");
    assert.deepEqual(pendente.checklists, []);

    const response = await auth(`/api/ibc/${ibc.id}/entrada-patio/concluir`);
    assert.equal(response.status, 422);
    assert.equal(response.body.code, "IBC_ENTRADA_SEM_CHECKLIST");
  });
});
