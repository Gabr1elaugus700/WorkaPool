import assert from "node:assert/strict";
import { describe, it, mock } from "node:test";
import express from "express";
import jwt from "jsonwebtoken";
import { Role } from "@prisma/client";
import request from "supertest";
import ibcRoutes from "../../../../src/features/ibc/http/routes/IbcRoute";
import { assertCanOperarEntradaPatio } from "../../../../src/features/ibc/permissions/assertCanOperarEntradaPatio";
import { ListCargasAguardandoEntradaPatioUseCase } from "../../../../src/features/ibc/useCases/ListCargasAguardandoEntradaPatio.use-case";
import { AppError } from "../../../../src/utils/AppError";

function token(role: string): string {
  return jwt.sign({ id: "user-test", role }, "dev_secret");
}

function app() {
  const server = express();
  server.use(express.json());
  server.use("/api/ibc", ibcRoutes);
  return server;
}

const COLUNAS = [
  "/api/ibc/cargas-expedicao",
  "/api/ibc/expedicoes/em-viagem",
  "/api/ibc/expedicoes/aguardando-entrada",
] as const;

const OPERACAO = [
  { method: "post" as const, path: "/api/ibc/alocacoes", body: { codCar: 1, numPed: "1120", identificador: "H0045" } },
  { method: "put" as const, path: "/api/ibc/expedicoes/202/conciliacao", body: {} },
  { method: "post" as const, path: "/api/ibc/expedicoes/202/fechar-viagem", body: {} },
  { method: "post" as const, path: "/api/ibc/ibc-1/entrada-patio", body: { origem: "RETORNO" } },
  { method: "post" as const, path: "/api/ibc/ibc-1/inspecoes", body: {} },
  { method: "post" as const, path: "/api/ibc/ibc-1/entrada-patio/concluir", body: {} },
];

describe("quadro de expedição IBC — leitura das colunas", () => {
  it("deixa GERENTE_DPTO passar nas três listas do quadro", async () => {
    const server = app();
    const auth = { Authorization: `Bearer ${token("GERENTE_DPTO")}` };
    for (const path of COLUNAS) {
      const response = await request(server).get(path).set(auth);
      assert.notEqual(response.status, 401, path);
      assert.notEqual(response.status, 403, path);
    }
  });

  it("mantém LOGISTICA fora de Em viagem e Entrada no pátio", async () => {
    const server = app();
    const auth = { Authorization: `Bearer ${token("LOGISTICA")}` };
    for (const path of ["/api/ibc/expedicoes/em-viagem", "/api/ibc/expedicoes/aguardando-entrada"]) {
      const response = await request(server).get(path).set(auth);
      assert.equal(response.status, 403, path);
    }
  });

  it("mantém preparar, conciliar, fechar, abrir, inspecionar e concluir só para ADMIN e ALMOX", async () => {
    const server = app();
    const auth = { Authorization: `Bearer ${token("GERENTE_DPTO")}` };
    for (const operacao of OPERACAO) {
      const response = await request(server)[operacao.method](operacao.path).set(auth).send(operacao.body);
      assert.equal(response.status, 403, `${operacao.method} ${operacao.path}`);
    }
    assert.equal(
      (await request(server).get("/api/ibc/entradas-patio").set(auth)).status,
      403,
    );
  });

  it("lista a coluna Entrada no pátio para GERENTE_DPTO por leitura, sem alargar a operação", async () => {
    const listCargasAguardandoEntrada = mock.fn(async () => [
      {
        id: "carga-1",
        codCar: 384,
        destino: "Teste - Dezembro",
        situacao: "FECHADA",
        previsaoSaida: new Date("2026-12-05T00:00:00.000Z"),
        viagemFechadaEm: new Date("2026-12-01T18:40:00.000Z"),
        ibcIdsPendentes: ["ibc-1"],
      },
    ]);
    const useCase = new ListCargasAguardandoEntradaPatioUseCase(
      { listCargasAguardandoEntrada },
      {
        listPendentes: mock.fn(async () => [
          {
            id: "entrada-ibc-1",
            ibcId: "ibc-1",
            identificador: "HMH00008",
            origem: "RETORNO",
            abertoEm: new Date("2026-12-01T19:00:00.000Z"),
            motivoInaptidao: "AGUARDANDO_INSPECAO",
            checklists: [],
            escolha: "nenhuma",
            sugestaoChecklistModeloId: null,
            opcoesChecklist: [],
          },
        ]),
      },
    );

    const result = await useCase.execute(Role.GERENTE_DPTO);
    assert.deepEqual(
      result.cargas.map((carga) => carga.codCar),
      [384],
    );

    await assert.rejects(
      () => useCase.execute(Role.LOGISTICA),
      (error: unknown) => {
        assert.ok(error instanceof AppError);
        assert.equal(error.statusCode, 403);
        assert.equal(error.code, "IBC_ENTRADA_LEITURA_FORBIDDEN");
        return true;
      },
    );
    assert.equal(listCargasAguardandoEntrada.mock.calls.length, 1);

    assert.throws(
      () => assertCanOperarEntradaPatio(Role.GERENTE_DPTO),
      (error: unknown) => {
        assert.ok(error instanceof AppError);
        assert.equal(error.statusCode, 403);
        assert.equal(error.code, "IBC_ENTRADA_FORBIDDEN");
        return true;
      },
    );
  });
});
