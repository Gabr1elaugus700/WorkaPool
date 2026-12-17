import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import express, { type Express } from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import { buildOpenApiDocument } from "../../../../src/docs/openapi/buildOpenApi";
import { ibcPaths } from "../../../../src/docs/paths/ibc.paths";
import ibcRoutes from "../../../../src/features/ibc/http/routes/IbcRoute";
import { createIbcAberturaRoutes } from "../../../../src/features/ibc/http/routes/IbcAberturaRoute";
import type { IIbcAberturaRepository } from "../../../../src/features/ibc/repositories/IIbcAberturaRepository";
import { aberturaPainelSchemas } from "../../../../src/features/ibc/schemas/aberturaPainel.schemas";
import type { LinhaAbertura } from "../../../../src/features/ibc/types/AberturaPainel.types";

const FICOU = new Date("2026-07-06T12:00:00.000Z");

function createToken(role: string, codRep?: number): string {
  const payload = codRep === undefined ? { id: "user-test", role } : { id: "user-test", role, codRep };
  return jwt.sign(payload, "dev_secret");
}

function linha(overrides: Partial<LinhaAbertura> = {}): LinhaAbertura {
  return {
    identificador: overrides.identificador ?? "HMS00001",
    cliente: overrides.cliente === undefined ? "Cliente A" : overrides.cliente,
    codCli: overrides.codCli === undefined ? "C1" : overrides.codCli,
    codRep: overrides.codRep === undefined ? 17 : overrides.codRep,
    ficouEm: overrides.ficouEm === undefined ? FICOU : overrides.ficouEm,
    custodia: overrides.custodia ?? "CLIENTE",
    motivoBaixa: overrides.motivoBaixa === undefined ? null : overrides.motivoBaixa,
    baixadoEm: overrides.baixadoEm === undefined ? null : overrides.baixadoEm,
    convertedToContainerId:
      overrides.convertedToContainerId === undefined ? null : overrides.convertedToContainerId,
    alocacaoEncerradaEm:
      overrides.alocacaoEncerradaEm === undefined ? null : overrides.alocacaoEncerradaEm,
  };
}

function appCom(linhas: LinhaAbertura[] = [linha()]): { app: Express; chamadas: number } {
  const estado = { chamadas: 0 };
  const repository: IIbcAberturaRepository = {
    listar: async () => {
      estado.chamadas += 1;
      return linhas;
    },
  };
  const app = express();
  app.use(express.json());
  app.use("/api/ibc/aberturas", createIbcAberturaRoutes(repository));
  return {
    app,
    get chamadas() {
      return estado.chamadas;
    },
  };
}

function appProducao(): Express {
  const app = express();
  app.use(express.json());
  app.use("/api/ibc", ibcRoutes);
  return app;
}

describe("GET /api/ibc/aberturas", () => {
  it("retorna 401 sem token", async () => {
    const response = await request(appProducao()).get("/api/ibc/aberturas");
    assert.equal(response.status, 401);
  });

  for (const role of ["USER", "MOTORISTA"] as const) {
    it(`retorna 403 ${role} com IBC_ABERTURAS_FORBIDDEN`, async () => {
      const response = await request(appProducao())
        .get("/api/ibc/aberturas")
        .set("Authorization", `Bearer ${createToken(role)}`);
      assert.equal(response.status, 403);
      assert.equal(response.body.code, "IBC_ABERTURAS_FORBIDDEN");
    });
  }

  it("ALMOX recebe o documento, com o codRep na linha", async () => {
    const { app } = appCom();
    const response = await request(app)
      .get("/api/ibc/aberturas")
      .set("Authorization", `Bearer ${createToken("ALMOX")}`);

    const parsed = aberturaPainelSchemas.painel.safeParse(response.body);
    assert.equal(response.status, 200);
    assert.equal(parsed.success, true);
    if (!parsed.success) return;
    assert.equal(parsed.data.clientes[0]?.ibcs[0]?.identificador, "HMS00001");
    assert.equal(parsed.data.clientes[0]?.ibcs[0]?.codRep, 17);
    assert.equal(parsed.data.clientes[0]?.cliente, "Cliente A");
    assert.equal(parsed.data.cards.total, 1);
  });

  it("VENDAS sem codRep recebe documento vazio sem ler o pool", async () => {
    const harness = appCom();
    const response = await request(harness.app)
      .get("/api/ibc/aberturas")
      .set("Authorization", `Bearer ${createToken("VENDAS")}`);

    assert.equal(response.status, 200);
    assert.deepEqual(response.body, {
      cards: { total: 0, noPrazo: 0, atencao: 0, prazoVencido: 0 },
      clientes: [],
    });
    assert.equal(harness.chamadas, 0);
  });
});

describe("OpenAPI do painel de aberturas", () => {
  it("registra GET /api/ibc/aberturas sem query", () => {
    const document = buildOpenApiDocument(ibcPaths);
    const operacao = document.paths["/api/ibc/aberturas"]?.get as {
      responses: Record<string, unknown>;
      security?: unknown[];
      parameters?: unknown[];
    };

    assert.ok(operacao);
    assert.deepEqual(Object.keys(operacao.responses).sort(), ["200", "401", "403", "500"]);
    assert.deepEqual(operacao.security, [{ bearerAuth: [] }]);
    assert.equal(operacao.parameters, undefined);

    const route = readFileSync(join(process.cwd(), "src/features/ibc/http/routes/IbcRoute.ts"), "utf8");
    const lista = route.indexOf('"/aberturas"');
    const porId = route.indexOf('"/:id"');
    assert.ok(lista >= 0);
    assert.ok(porId > lista);
  });
});
