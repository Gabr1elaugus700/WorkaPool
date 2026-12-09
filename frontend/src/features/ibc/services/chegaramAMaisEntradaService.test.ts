import { afterEach, beforeEach, describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import { chegaramAMaisEntradaService } from "./chegaramAMaisEntradaService";

const originalFetch = globalThis.fetch;
const originalLocalStorage = globalThis.localStorage;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("chegaramAMaisEntradaService", () => {
  beforeEach(() => {
    globalThis.localStorage = {
      getItem: () => "test-token",
      setItem: () => undefined,
      removeItem: () => undefined,
      clear: () => undefined,
      key: () => null,
      length: 0,
    } as Storage;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    globalThis.localStorage = originalLocalStorage;
    mock.restoreAll();
  });

  it("busca aberturas na empresa e aponta o container escolhido", async () => {
    const chamadas: Array<{ url: string; method: string; body: unknown }> = [];
    globalThis.fetch = mock.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      chamadas.push({
        url: String(input),
        method: init?.method ?? "GET",
        body: init?.body ? JSON.parse(String(init.body)) : null,
      });
      if (String(input).includes("/aberturas")) {
        return jsonResponse({
          aberturas: [{ ibcId: "ibc-10", identificador: "HM10", codCli: "CLI-42", cliente: "Química Norte", numPed: "9001" }],
        });
      }
      return jsonResponse({
        cardId: "card-1",
        ibcId: "ibc-10",
        identificador: "HM10",
        entradaPatioId: "entrada-1",
        origem: "CHEGARAM_A_MAIS",
        resolucao: "ABERTURA",
      }, 201);
    }) as typeof fetch;

    const lista = await chegaramAMaisEntradaService.listarAberturas(" hm10 ");
    const apontada = await chegaramAMaisEntradaService.apontarAbertura("card-1", "ibc-10");

    assert.equal(lista.aberturas[0]?.identificador, "HM10");
    assert.equal(apontada.resolucao, "ABERTURA");
    assert.match(chamadas[0]?.url ?? "", /\/api\/ibc\/chegaram-a-mais\/aberturas\?busca=hm10$/);
    assert.equal(chamadas[0]?.method, "GET");
    assert.match(chamadas[1]?.url ?? "", /\/api\/ibc\/entrar-chegaram-a-mais\/card-1\/abertura$/);
    assert.equal(chamadas[1]?.method, "POST");
    assert.deepEqual(chamadas[1]?.body, { ibcId: "ibc-10" });
  });
});
