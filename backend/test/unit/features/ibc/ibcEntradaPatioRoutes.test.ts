import assert from "node:assert/strict";
import { describe, it } from "node:test";
import express from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import ibcRoutes from "../../../../src/features/ibc/http/routes/IbcRoute";

function token(role: string): string {
  return jwt.sign({ id: "user-test", role }, "dev_secret");
}

function app() {
  const server = express();
  server.use(express.json());
  server.use("/api/ibc", ibcRoutes);
  return server;
}

describe("rotas de entrada no pátio", () => {
  it("recusa anônimo e LOGISTICA antes de abrir, listar ou concluir", async () => {
    const server = app();
    assert.equal((await request(server).get("/api/ibc/entradas-patio")).status, 401);
    assert.equal((await request(server).post("/api/ibc/ibc-1/entrada-patio").send({ origem: "RETORNO" })).status, 401);
    assert.equal((await request(server).post("/api/ibc/ibc-1/entrada-patio/concluir")).status, 401);
    assert.equal((await request(server).post("/api/ibc/ibc-1/entrada-patio/checklist").send({ checklistModeloId: "00000000-0000-4000-8000-000000000001" })).status, 401);

    const auth = { Authorization: `Bearer ${token("LOGISTICA")}` };
    assert.equal((await request(server).get("/api/ibc/entradas-patio").set(auth)).status, 403);
    assert.equal((await request(server).post("/api/ibc/ibc-1/entrada-patio").set(auth).send({ origem: "RETORNO" })).status, 403);
    assert.equal((await request(server).post("/api/ibc/ibc-1/entrada-patio/concluir").set(auth)).status, 403);
    assert.equal((await request(server).post("/api/ibc/ibc-1/entrada-patio/checklist").set(auth).send({ checklistModeloId: "00000000-0000-4000-8000-000000000001" })).status, 403);
  });

  it("recusa corpo inválido com 400 sem gravar", async () => {
    const response = await request(app())
      .post("/api/ibc/ibc-1/entrada-patio")
      .set("Authorization", `Bearer ${token("ALMOX")}`)
      .send({ origem: "EMPRESTIMO" });
    assert.equal(response.status, 400);
    assert.equal(response.body.code, "IBC_ENTRADA_INVALID_BODY");
  });

  it("recusa corpo inválido ao vincular checklist de entrada", async () => {
    const response = await request(app())
      .post("/api/ibc/ibc-1/entrada-patio/checklist")
      .set("Authorization", `Bearer ${token("ALMOX")}`)
      .send({ checklistModeloId: "nao-uuid" });
    assert.equal(response.status, 400);
    assert.equal(response.body.code, "IBC_ENTRADA_CHECKLIST_INVALID_BODY");
  });

  it("não publica CHEGARAM_A_MAIS na abertura manual", async () => {
    const response = await request(app())
      .post("/api/ibc/ibc-1/entrada-patio")
      .set("Authorization", `Bearer ${token("ALMOX")}`)
      .send({ origem: "CHEGARAM_A_MAIS" });
    assert.equal(response.status, 400);
    assert.equal(response.body.code, "IBC_ENTRADA_INVALID_BODY");
  });

  it("exige ALMOX ou ADMIN para buscar e apontar venda no card", async () => {
    const server = app();
    assert.equal((await request(server).get("/api/ibc/chegaram-a-mais/vendas?q=HM")).status, 401);
    assert.equal((await request(server).post("/api/ibc/entrar-chegaram-a-mais/card-1/venda").send({ identificador: "HM-1" })).status, 401);

    const auth = { Authorization: `Bearer ${token("LOGISTICA")}` };
    assert.equal((await request(server).get("/api/ibc/chegaram-a-mais/vendas?q=HM").set(auth)).status, 403);
    assert.equal((await request(server).post("/api/ibc/entrar-chegaram-a-mais/card-1/venda").set(auth).send({ identificador: "HM-1" })).status, 403);

    const almox = { Authorization: `Bearer ${token("ALMOX")}` };
    const vazio = await request(server).post("/api/ibc/entrar-chegaram-a-mais/card-1/venda").set(almox).send({});
    assert.equal(vazio.status, 400);
    assert.equal(vazio.body.code, "IBC_CHEGARAM_A_MAIS_INVALID_BODY");
  });
});
