import assert from "node:assert/strict";
import { describe, it } from "node:test";
import express, { Express } from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import {
  MotivoLogMovimentacaoCarga,
  OrigemLogMovimentacaoCarga,
  PrismaClient,
  Role,
} from "@prisma/client";
import { buildOpenApiDocument } from "../../../../../src/docs/openapi/buildOpenApi";
import { logMovimentacaoCargaContracts } from "../../../../../src/features/cargo/contracts/logMovimentacaoCarga.contracts";
import { LogMovimentacaoCargaController } from "../../../../../src/features/cargo/http/controllers/LogMovimentacaoCargaController";
import cargoRoutes from "../../../../../src/features/cargo/http/routes/CargoRoute";
import {
  AppendLogMovimentacaoCargaInput,
  LogMovimentacaoCargaRecord,
  LogMovimentacaoCargaRepository,
} from "../../../../../src/features/cargo/repositories/LogMovimentacaoCargaRepository";
import type { PedidoCodRepLookup } from "../../../../../src/features/cargo/repositories/PedidoCodRepLookup";

type StoredMovimento = {
  id: string;
  codCar: number;
  numPed: number;
  ocorridoEm: Date;
  origem: "USUARIO" | "WATCHDOG";
  usuarioId: string | null;
  role: Role | null;
  motivo: AppendLogMovimentacaoCargaInput["motivo"];
  sitpedAntes: number | null;
  sitpedAgora: number | null;
  pesoConfirmado: number | null;
  pesoObservado: number | null;
  posCarAntes: number | null;
  posCarAgora: number | null;
  codCarDestino: number | null;
};

type Where = { numPed: number } | { codCar: number };
type OrderClause = { ocorridoEm: "asc" | "desc" };

function createMemoryPrisma(): PrismaClient {
  const rows: StoredMovimento[] = [];
  let sequence = 0;
  const db = {
    logMovimentacaoCarga: {
      async create(args: { data: Omit<StoredMovimento, "id"> }): Promise<StoredMovimento> {
        sequence += 1;
        const stored: StoredMovimento = { ...args.data, id: `mov-${sequence}` };
        rows.push(stored);
        return { ...stored };
      },
      async findMany(args: { where: Where; orderBy: OrderClause[] }): Promise<StoredMovimento[]> {
        return rows
          .filter((row) => ("numPed" in args.where ? row.numPed === args.where.numPed : row.codCar === args.where.codCar))
          .sort((left, right) => {
            for (const clause of args.orderBy) {
              const delta = left.ocorridoEm.getTime() - right.ocorridoEm.getTime();
              if (delta !== 0) return clause.ocorridoEm === "desc" ? -delta : delta;
            }
            return 0;
          })
          .map((row) => ({ ...row }));
      },
    },
  };
  return db as unknown as PrismaClient;
}

const noErpLookup: PedidoCodRepLookup = {
  async findCodRepByNumPeds(): Promise<ReadonlyMap<number, number>> {
    throw new Error("ERP não deve ser lido para papel que vê a carga inteira");
  },
};

const app: Express = express();
app.use(express.json());
app.use("/api/cargo", cargoRoutes);

function createApp(
  log: LogMovimentacaoCargaRepository = new LogMovimentacaoCargaRepository(createMemoryPrisma()),
  representantes: PedidoCodRepLookup = noErpLookup,
): Express {
  LogMovimentacaoCargaController.useDeps({ log, representantes });
  return app;
}

function decisao(
  overrides: Partial<AppendLogMovimentacaoCargaInput> & Pick<AppendLogMovimentacaoCargaInput, "ocorridoEm" | "motivo">,
): AppendLogMovimentacaoCargaInput {
  return {
    codCar: 321,
    numPed: 4401,
    origem: OrigemLogMovimentacaoCarga.USUARIO,
    usuarioId: "6d2f1a0e-7b3c-4d5e-8f90-1a2b3c4d5e6f",
    role: Role.LOGISTICA,
    sitpedAntes: 2,
    sitpedAgora: 1,
    pesoConfirmado: 180.5,
    pesoObservado: 180.125,
    posCarAntes: null,
    posCarAgora: 3,
    codCarDestino: null,
    ...overrides,
  };
}

function createToken(role: Role, codRep?: number): string {
  return jwt.sign({ id: "user-test", role, codRep }, "dev_secret");
}

describe("GET log de movimentação", { concurrency: false }, () => {
  it("não consulta a carga sem token", async () => {
    const response = await request(createApp()).get("/api/cargo/321/movimentos");

    assert.equal(response.status, 401);
    assert.equal(response.body.error, "Token ausente");
  });

  it("não consulta o pedido sem token", async () => {
    const response = await request(createApp()).get("/api/cargo/pedido/4401/movimentos");

    assert.equal(response.status, 401);
    assert.equal(response.body.error, "Token ausente");
  });

  it("recusa MOTORISTA na trilha da carga", async () => {
    const response = await request(createApp())
      .get("/api/cargo/321/movimentos")
      .set("Authorization", `Bearer ${createToken(Role.MOTORISTA)}`);

    assert.equal(response.status, 403);
    assert.equal(response.body.error, "Acesso negado");
  });

  it("recusa MOTORISTA na trilha do pedido", async () => {
    const response = await request(createApp())
      .get("/api/cargo/pedido/4401/movimentos")
      .set("Authorization", `Bearer ${createToken(Role.MOTORISTA)}`);

    assert.equal(response.status, 403);
    assert.equal(response.body.error, "Acesso negado");
  });

  it("devolve a trilha da carga da decisão mais recente para a mais antiga", async () => {
    const log = new LogMovimentacaoCargaRepository(createMemoryPrisma());
    const alocou = await log.append(
      decisao({
        ocorridoEm: new Date("2026-12-01T12:00:00.000Z"),
        motivo: MotivoLogMovimentacaoCarga.ALOCOU,
      }),
    );
    const tirou = await log.append(
      decisao({
        ocorridoEm: new Date("2026-12-03T15:04:00.000Z"),
        motivo: MotivoLogMovimentacaoCarga.TIROU,
        origem: OrigemLogMovimentacaoCarga.WATCHDOG,
        usuarioId: null,
        role: null,
        sitpedAntes: 1,
        sitpedAgora: 4,
        posCarAntes: 3,
        posCarAgora: 0,
      }),
    );
    await log.append(
      decisao({
        codCar: 100,
        numPed: 4402,
        codCarDestino: 321,
        ocorridoEm: new Date("2026-12-04T08:00:00.000Z"),
        motivo: MotivoLogMovimentacaoCarga.MUDOU_DE_CARGA,
      }),
    );

    const response = await request(createApp(log))
      .get("/api/cargo/321/movimentos")
      .set("Authorization", `Bearer ${createToken(Role.LOGISTICA)}`);

    assert.equal(response.status, 200);
    assert.deepEqual(
      response.body.map((row: LogMovimentacaoCargaRecord) => row.id),
      [tirou.id, alocou.id],
    );
    assert.deepEqual(response.body[0], {
      id: tirou.id,
      codCar: 321,
      numPed: 4401,
      ocorridoEm: "2026-12-03T15:04:00.000Z",
      origem: "WATCHDOG",
      usuarioId: null,
      role: null,
      motivo: "TIROU",
      sitpedAntes: 1,
      sitpedAgora: 4,
      pesoConfirmado: 180.5,
      pesoObservado: 180.125,
      posCarAntes: 3,
      posCarAgora: 0,
      codCarDestino: null,
    });
  });

  it("devolve lista vazia quando a carga não tem movimento", async () => {
    const response = await request(createApp())
      .get("/api/cargo/321/movimentos")
      .set("Authorization", `Bearer ${createToken(Role.ADMIN)}`);

    assert.equal(response.status, 200);
    assert.deepEqual(response.body, []);
  });

  it("devolve a trilha do pedido da decisão mais recente para a mais antiga", async () => {
    const log = new LogMovimentacaoCargaRepository(createMemoryPrisma());
    const antiga = await log.append(
      decisao({
        codCar: 200,
        ocorridoEm: new Date("2026-11-02T10:00:00.000Z"),
        motivo: MotivoLogMovimentacaoCarga.ALOCOU,
      }),
    );
    const recente = await log.append(
      decisao({
        codCar: 321,
        ocorridoEm: new Date("2026-11-20T10:00:00.000Z"),
        motivo: MotivoLogMovimentacaoCarga.MUDOU_DE_CARGA,
        codCarDestino: 200,
      }),
    );

    const response = await request(createApp(log))
      .get("/api/cargo/pedido/4401/movimentos")
      .set("Authorization", `Bearer ${createToken(Role.ALMOX)}`);

    assert.equal(response.status, 200);
    assert.deepEqual(
      response.body.map((row: LogMovimentacaoCargaRecord) => row.id),
      [recente.id, antiga.id],
    );
    assert.equal(response.body[0].codCarDestino, 200);
  });

  it("devolve lista vazia quando o pedido não tem movimento", async () => {
    const response = await request(createApp())
      .get("/api/cargo/pedido/4401/movimentos")
      .set("Authorization", `Bearer ${createToken(Role.USER)}`);

    assert.equal(response.status, 200);
    assert.deepEqual(response.body, []);
  });

  it("mostra a VENDAS só o movimento dos pedidos do próprio codRep", async () => {
    const log = new LogMovimentacaoCargaRepository(createMemoryPrisma());
    const proprioAntigo = await log.append(
      decisao({
        numPed: 4401,
        ocorridoEm: new Date("2026-12-01T12:00:00.000Z"),
        motivo: MotivoLogMovimentacaoCarga.ALOCOU,
      }),
    );
    const proprioRecente = await log.append(
      decisao({
        numPed: 4401,
        ocorridoEm: new Date("2026-12-02T12:00:00.000Z"),
        motivo: MotivoLogMovimentacaoCarga.TIROU,
      }),
    );
    await log.append(
      decisao({
        numPed: 4402,
        ocorridoEm: new Date("2026-12-03T12:00:00.000Z"),
        motivo: MotivoLogMovimentacaoCarga.ALOCOU,
      }),
    );
    const app = createApp(log, mapLookup({ 4401: 7, 4402: 8 }));

    const carga = await request(app)
      .get("/api/cargo/321/movimentos")
      .set("Authorization", `Bearer ${createToken(Role.VENDAS, 7)}`);
    const pedidoAlheio = await request(app)
      .get("/api/cargo/pedido/4402/movimentos")
      .set("Authorization", `Bearer ${createToken(Role.VENDAS, 7)}`);
    const pedidoProprio = await request(app)
      .get("/api/cargo/pedido/4401/movimentos")
      .set("Authorization", `Bearer ${createToken(Role.VENDAS, 7)}`);
    const semCodRep = await request(app)
      .get("/api/cargo/321/movimentos")
      .set("Authorization", `Bearer ${createToken(Role.VENDAS)}`);

    assert.equal(carga.status, 200);
    assert.deepEqual(
      carga.body.map((row: LogMovimentacaoCargaRecord) => row.id),
      [proprioRecente.id, proprioAntigo.id],
    );
    assert.equal(pedidoAlheio.status, 200);
    assert.deepEqual(pedidoAlheio.body, []);
    assert.deepEqual(
      pedidoProprio.body.map((row: LogMovimentacaoCargaRecord) => row.id),
      [proprioRecente.id, proprioAntigo.id],
    );
    assert.deepEqual(semCodRep.body, []);
  });

  it("pagina só os pedidos do codRep, mesmo quando a decisão mais recente é de outro", async () => {
    const log = new LogMovimentacaoCargaRepository(createMemoryPrisma());
    const proprio = await log.append(
      decisao({
        numPed: 4401,
        ocorridoEm: new Date("2026-12-01T12:00:00.000Z"),
        motivo: MotivoLogMovimentacaoCarga.ALOCOU,
      }),
    );
    await log.append(
      decisao({
        numPed: 4402,
        ocorridoEm: new Date("2026-12-03T12:00:00.000Z"),
        motivo: MotivoLogMovimentacaoCarga.TIROU,
      }),
    );

    const response = await request(createApp(log, mapLookup({ 4401: 7, 4402: 8 })))
      .get("/api/cargo/321/movimentos")
      .query({ limit: 1 })
      .set("Authorization", `Bearer ${createToken(Role.VENDAS, 7)}`);

    assert.equal(response.status, 200);
    assert.deepEqual(
      response.body.map((row: LogMovimentacaoCargaRecord) => row.id),
      [proprio.id],
    );
  });

  it("pagina a trilha pela data, sem pular decisão no mesmo instante", async () => {
    const log = new LogMovimentacaoCargaRepository(createMemoryPrisma());
    const maisAntiga = await log.append(
      decisao({
        ocorridoEm: new Date("2026-12-01T10:00:00.000Z"),
        motivo: MotivoLogMovimentacaoCarga.ALOCOU,
      }),
    );
    const mesmoInstanteA = await log.append(
      decisao({
        ocorridoEm: new Date("2026-12-03T10:00:00.000Z"),
        motivo: MotivoLogMovimentacaoCarga.TIROU,
      }),
    );
    const mesmoInstanteB = await log.append(
      decisao({
        ocorridoEm: new Date("2026-12-03T10:00:00.000Z"),
        motivo: MotivoLogMovimentacaoCarga.VOLTOU_POSICAO,
        numPed: 4402,
      }),
    );
    const app = createApp(log);
    const token = createToken(Role.GERENTE_DPTO);

    const primeira = await request(app)
      .get("/api/cargo/321/movimentos")
      .query({ limit: 1 })
      .set("Authorization", `Bearer ${token}`);
    const segunda = await request(app)
      .get("/api/cargo/321/movimentos")
      .query({
        limit: 1,
        before: primeira.body[0].ocorridoEm,
        beforeId: primeira.body[0].id,
      })
      .set("Authorization", `Bearer ${token}`);
    const terceira = await request(app)
      .get("/api/cargo/pedido/4401/movimentos")
      .query({
        limit: 1,
        before: segunda.body[0].ocorridoEm,
        beforeId: segunda.body[0].id,
      })
      .set("Authorization", `Bearer ${token}`);

    assert.deepEqual(
      primeira.body.map((row: LogMovimentacaoCargaRecord) => row.id),
      [mesmoInstanteB.id],
    );
    assert.deepEqual(
      segunda.body.map((row: LogMovimentacaoCargaRecord) => row.id),
      [mesmoInstanteA.id],
    );
    assert.deepEqual(
      terceira.body.map((row: LogMovimentacaoCargaRecord) => row.id),
      [maisAntiga.id],
    );
  });

  it("limita a página a 50 quando a query não pede outro tamanho", async () => {
    const log = new LogMovimentacaoCargaRepository(createMemoryPrisma());
    for (let minute = 0; minute < 51; minute += 1) {
      await log.append(
        decisao({
          ocorridoEm: new Date(Date.UTC(2026, 0, 1, 0, minute)),
          motivo: MotivoLogMovimentacaoCarga.ALOCOU,
        }),
      );
    }

    const response = await request(createApp(log))
      .get("/api/cargo/321/movimentos")
      .set("Authorization", `Bearer ${createToken(Role.LOGISTICA)}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.length, 50);
    assert.equal(response.body[0].ocorridoEm, "2026-01-01T00:50:00.000Z");
    assert.equal(response.body[49].ocorridoEm, "2026-01-01T00:01:00.000Z");
  });

  it("rejeita cursor de data incompleto e código que não é número", async () => {
    const app = createApp();
    const token = createToken(Role.LOGISTICA);

    const cursor = await request(app)
      .get("/api/cargo/321/movimentos")
      .query({ before: "2026-12-03T10:00:00.000Z" })
      .set("Authorization", `Bearer ${token}`);
    const carga = await request(app)
      .get("/api/cargo/abc/movimentos")
      .set("Authorization", `Bearer ${token}`);
    const pedido = await request(app)
      .get("/api/cargo/pedido/abc/movimentos")
      .set("Authorization", `Bearer ${token}`);

    assert.equal(cursor.status, 400);
    assert.equal(carga.status, 400);
    assert.equal(pedido.status, 400);
  });

  it("mostra a carga inteira para os outros papéis de leitura sem consultar o ERP", async () => {
    const log = new LogMovimentacaoCargaRepository(createMemoryPrisma());
    await log.append(
      decisao({
        numPed: 4401,
        ocorridoEm: new Date("2026-12-01T12:00:00.000Z"),
        motivo: MotivoLogMovimentacaoCarga.ALOCOU,
      }),
    );
    await log.append(
      decisao({
        numPed: 4402,
        ocorridoEm: new Date("2026-12-02T12:00:00.000Z"),
        motivo: MotivoLogMovimentacaoCarga.ALOCOU,
      }),
    );
    const app = createApp(log);

    for (const role of [Role.ADMIN, Role.USER, Role.LOGISTICA, Role.ALMOX, Role.GERENTE_DPTO]) {
      const response = await request(app)
        .get("/api/cargo/321/movimentos")
        .set("Authorization", `Bearer ${createToken(role)}`);
      assert.equal(response.status, 200);
      assert.equal(response.body.length, 2);
    }
  });

  it("documenta os dois GETs no contrato OpenAPI", () => {
    const document = buildOpenApiDocument(logMovimentacaoCargaContracts);
    const paths = document.paths as Record<string, { get?: { summary?: string } }>;

    assert.equal(
      paths["/api/cargo/{codCar}/movimentos"]?.get?.summary,
      "Consulta o log de movimentação da carga",
    );
    assert.equal(
      paths["/api/cargo/pedido/{numPed}/movimentos"]?.get?.summary,
      "Consulta o log de movimentação do pedido",
    );
  });
});

function mapLookup(owners: Record<number, number>): PedidoCodRepLookup {
  return {
    async findCodRepByNumPeds(numPeds: readonly number[]): Promise<ReadonlyMap<number, number>> {
      const found = new Map<number, number>();
      for (const numPed of numPeds) {
        const codRep = owners[numPed];
        if (codRep !== undefined) {
          found.set(numPed, codRep);
        }
      }
      return found;
    },
  };
}
