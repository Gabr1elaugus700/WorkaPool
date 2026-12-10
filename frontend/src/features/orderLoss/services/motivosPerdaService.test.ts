import { afterEach, beforeEach, describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import { motivosPerdaService } from "./motivosPerdaService";

const originalFetch = globalThis.fetch;
const originalLocalStorage = globalThis.localStorage;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("motivosPerdaService", () => {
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

  it("lista só motivos ativos para o vendedor", async () => {
    let requestedUrl = "";
    globalThis.fetch = mock.fn(async (input: RequestInfo | URL) => {
      requestedUrl = String(input);
      return jsonResponse([]);
    }) as typeof fetch;

    await motivosPerdaService.list(true);
    assert.match(requestedUrl, /\/api\/motivos-perda\?ativos=true$/);
  });

  it("cria motivo com nome e ordem", async () => {
    let body = "";
    globalThis.fetch = mock.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      body = String(init?.body ?? "");
      return jsonResponse({
        id: "1",
        nome: "Prazo",
        ativo: true,
        ordem: 6,
        createdAt: "2026-12-10T00:00:00.000Z",
        updatedAt: "2026-12-10T00:00:00.000Z",
      });
    }) as typeof fetch;

    const created = await motivosPerdaService.create({ nome: "Prazo", ordem: 6 });
    assert.equal(created.nome, "Prazo");
    assert.deepEqual(JSON.parse(body), { nome: "Prazo", ordem: 6 });
  });
});
