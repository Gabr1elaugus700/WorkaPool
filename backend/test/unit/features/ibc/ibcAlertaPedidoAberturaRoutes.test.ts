import assert from "node:assert/strict";
import { describe, it } from "node:test";
import express, { type Express } from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import { buildOpenApiDocument } from "../../../../src/docs/openapi/buildOpenApi";
import { ibcPaths } from "../../../../src/docs/paths/ibc.paths";
import { overviewCustomerPaths } from "../../../../src/docs/paths/overviewCustomer.paths";
import { usersPaths } from "../../../../src/docs/paths/users.paths";
import ibcRoutes from "../../../../src/features/ibc/http/routes/IbcRoute";
import { createIbcAlertaPedidoAberturaRoutes } from "../../../../src/features/ibc/http/routes/IbcAlertaPedidoAberturaRoute";
import type {
  AlertaPedidoAberturaRecord,
  AlertaPedidoAberturaRepository,
} from "../../../../src/features/ibc/repositories/AlertaPedidoAberturaRepository";
import { alertaPedidoAberturaSchemas } from "../../../../src/features/ibc/schemas/alertaPedidoAbertura.schemas";

const ALERTA_ID = "11111111-1111-4111-8111-111111111111";
const USER_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const USER_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

type Portas = Pick<AlertaPedidoAberturaRepository, "listarDoUsuario" | "dispensar">;

function token(userId: string): string {
  return jwt.sign({ id: userId, role: "VENDAS", codRep: 41 }, "dev_secret");
}

class Memoria implements Portas {
  dispensadoEm: Date | null = null;
  readonly alerta: AlertaPedidoAberturaRecord = {
    id: ALERTA_ID,
    codCar: 11411401,
    codCli: "C114A",
    cliente: "Alfa",
    texto: "Cliente Alfa (C114A) já tinha abertura quando a carga 11411401 fechou.",
    fechadaEm: new Date("2026-12-01T15:00:00.000Z"),
  };

  async listarDoUsuario(userId: string): Promise<AlertaPedidoAberturaRecord[]> {
    if (userId !== USER_A || this.dispensadoEm) return [];
    return [this.alerta];
  }

  async dispensar(
    alertaId: string,
    userId: string,
    dispensadoEm: Date,
  ): Promise<{ dispensadoEm: Date } | null> {
    if (alertaId !== ALERTA_ID || userId !== USER_A) return null;
    this.dispensadoEm ??= dispensadoEm;
    return { dispensadoEm: this.dispensadoEm };
  }
}

function appCom(memoria: Memoria): Express {
  const app = express();
  app.use(express.json());
  app.use("/api/ibc/alertas-pedido-abertura", createIbcAlertaPedidoAberturaRoutes(memoria));
  return app;
}

function appProducao(): Express {
  const app = express();
  app.use(express.json());
  app.use("/api/ibc", ibcRoutes);
  return app;
}

describe("GET e POST /api/ibc/alertas-pedido-abertura", () => {
  it("retorna 401 sem token", async () => {
    const app = appProducao();
    const listar = await request(app).get("/api/ibc/alertas-pedido-abertura");
    const dispensar = await request(app).post(
      `/api/ibc/alertas-pedido-abertura/${ALERTA_ID}/dispensar`,
    );
    assert.equal(listar.status, 401);
    assert.equal(dispensar.status, 401);
  });

  it("lista a cópia de quem chama e dispensar a de outro é 404", async () => {
    const memoria = new Memoria();
    const app = appCom(memoria);

    const lista = await request(app)
      .get("/api/ibc/alertas-pedido-abertura")
      .set("Authorization", `Bearer ${token(USER_A)}`);
    assert.equal(lista.status, 200);
    assert.equal(alertaPedidoAberturaSchemas.lista.safeParse(lista.body).success, true);
    assert.equal(lista.body.alertas[0].id, ALERTA_ID);

    const alheio = await request(app)
      .post(`/api/ibc/alertas-pedido-abertura/${ALERTA_ID}/dispensar`)
      .set("Authorization", `Bearer ${token(USER_B)}`);
    assert.equal(alheio.status, 404);
    assert.equal(alheio.body.code, "IBC_ALERTA_PEDIDO_ABERTURA_NAO_ENCONTRADO");

    const primeira = await request(app)
      .post(`/api/ibc/alertas-pedido-abertura/${ALERTA_ID}/dispensar`)
      .set("Authorization", `Bearer ${token(USER_A)}`);
    const segunda = await request(app)
      .post(`/api/ibc/alertas-pedido-abertura/${ALERTA_ID}/dispensar`)
      .set("Authorization", `Bearer ${token(USER_A)}`);
    assert.equal(primeira.status, 200);
    assert.equal(alertaPedidoAberturaSchemas.dispensa.safeParse(primeira.body).success, true);
    assert.equal(segunda.status, 200);
    assert.equal(segunda.body.dispensadoEm, primeira.body.dispensadoEm);

    const depois = await request(app)
      .get("/api/ibc/alertas-pedido-abertura")
      .set("Authorization", `Bearer ${token(USER_A)}`);
    assert.deepEqual(depois.body.alertas, []);
  });
});

describe("OpenAPI do alerta de pedido com abertura", () => {
  it("registra a lista e a dispensa com 401 e 404", () => {
    const document = buildOpenApiDocument([
      ...usersPaths,
      ...overviewCustomerPaths,
      ...ibcPaths,
    ]);
    const listar = document.paths["/api/ibc/alertas-pedido-abertura"]?.get as {
      responses: Record<string, unknown>;
      security?: unknown[];
    };
    const dispensar = document.paths["/api/ibc/alertas-pedido-abertura/{id}/dispensar"]?.post as {
      responses: Record<string, unknown>;
    };

    assert.ok(listar);
    assert.deepEqual(listar.security, [{ bearerAuth: [] }]);
    assert.deepEqual(Object.keys(listar.responses).sort(), ["200", "401", "500"]);
    assert.ok(dispensar);
    assert.deepEqual(Object.keys(dispensar.responses).sort(), ["200", "400", "401", "404", "500"]);
  });
});
