import assert from "node:assert/strict";
import { after, afterEach, before, beforeEach, describe, it, mock } from "node:test";
import { JSDOM } from "jsdom";
import React from "react";
import { useConciliacaoViagem } from "./useConciliacaoViagem";
import type { ConciliacaoViagemDTO } from "../types/conciliacaoViagem.types";

type Rtl = typeof import("@testing-library/react");

const originalFetch = globalThis.fetch;
const originalLocalStorage = globalThis.localStorage;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function viagem(chegaramAMais: number): ConciliacaoViagemDTO {
  return {
    codCar: 383,
    expedicaoIbcId: "exp",
    viagemFechadaEm: null,
    chegaramAMais,
    itens: [],
    pedidos: [],
    clientes: [],
  };
}

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/" });

function installDomGlobals(): void {
  const win = dom.window;
  const globals: Record<string, unknown> = {
    window: win,
    document: win.document,
    navigator: win.navigator,
    HTMLElement: win.HTMLElement,
    Node: win.Node,
    IS_REACT_ACT_ENVIRONMENT: true,
  };
  for (const [key, value] of Object.entries(globals)) {
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  }
}

describe("useConciliacaoViagem — Chegaram a mais", () => {
  let rtl: Rtl;
  const puts: unknown[] = [];

  before(async () => {
    installDomGlobals();
    rtl = await import("@testing-library/react");
  });

  beforeEach(() => {
    puts.length = 0;
    globalThis.localStorage = {
      getItem: () => "test-token",
      setItem: () => undefined,
      removeItem: () => undefined,
      clear: () => undefined,
      key: () => null,
      length: 0,
    } as Storage;
    globalThis.fetch = mock.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "PUT") {
        const body: unknown = JSON.parse(String(init.body ?? "{}"));
        puts.push(body);
        const quantidade = body && typeof body === "object" && "chegaramAMais" in body
          && typeof body.chegaramAMais === "number"
          ? body.chegaramAMais
          : 0;
        return jsonResponse(viagem(quantidade));
      }
      return jsonResponse({
        ...viagem(2),
        chegaramAMaisLinhas: [
          { identificador: "HM1", semIdentificador: false },
          { identificador: null, semIdentificador: true },
        ],
      });
    }) as typeof fetch;
  });

  afterEach(() => {
    rtl.cleanup();
    globalThis.fetch = originalFetch;
    globalThis.localStorage = originalLocalStorage;
    mock.restoreAll();
  });

  after(() => {
    dom.window.close();
  });

  function Tela(): React.ReactElement {
    const conciliacao = useConciliacaoViagem(383, true, () => undefined);
    if (!conciliacao.viagem) return React.createElement("p", null, "carregando");
    return React.createElement(
      "div",
      null,
      React.createElement("span", null, String(conciliacao.viagem.chegaramAMais)),
      React.createElement("button", { type: "button", onClick: conciliacao.aumentarChegaramAMais }, "+"),
      React.createElement("button", { type: "button", onClick: conciliacao.diminuirChegaramAMais }, "−"),
      React.createElement("button", { type: "button", onClick: () => void conciliacao.salvarAndamento() }, "Salvar andamento"),
    );
  }

  it("soma e subtrai o inteiro e grava só a quantidade, sem linhas", async () => {
    const view = rtl.render(React.createElement(Tela));
    assert.equal(await view.findByText("2"), view.getByText("2"));
    await rtl.act(async () => {
      view.getByRole("button", { name: "+" }).click();
      view.getByRole("button", { name: "+" }).click();
    });
    assert.equal(view.getByText("4").textContent, "4");
    await rtl.act(async () => {
      view.getByRole("button", { name: "−" }).click();
    });
    assert.equal(view.getByText("3").textContent, "3");
    await rtl.act(async () => {
      view.getByRole("button", { name: "Salvar andamento" }).click();
    });
    assert.equal(puts.length, 1);
    assert.deepEqual(puts[0], { itens: [], chegaramAMais: 3 });
  });
});
