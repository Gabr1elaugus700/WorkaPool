import assert from "node:assert/strict";
import { after, afterEach, before, describe, it } from "node:test";
import { JSDOM } from "jsdom";
import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import type { EntradaPatioFilaItem } from "../types/ibcEntradaPatio.types";
import type EntradaPatioCardType from "./EntradaPatioCard";
import type ChegaramAMaisEntradaCardType from "./ChegaramAMaisEntradaCard";
import type StageTrocaCardType from "./StageTrocaCard";

type Rtl = typeof import("@testing-library/react");

const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  pretendToBeVisual: true,
  url: "http://localhost/",
});

function installDomGlobals(): void {
  const win = dom.window;
  const globals: Record<string, unknown> = {
    window: win,
    document: win.document,
    navigator: win.navigator,
    Event: win.Event,
    CustomEvent: win.CustomEvent,
    EventTarget: win.EventTarget,
    KeyboardEvent: win.KeyboardEvent,
    MouseEvent: win.MouseEvent,
    PointerEvent: win.MouseEvent,
    FocusEvent: win.FocusEvent,
    UIEvent: win.UIEvent,
    getComputedStyle: win.getComputedStyle.bind(win),
    requestAnimationFrame: (cb: FrameRequestCallback) => setTimeout(() => cb(Date.now()), 0),
    cancelAnimationFrame: (id: number) => clearTimeout(id),
    IS_REACT_ACT_ENVIRONMENT: true,
  };
  for (const [key, value] of Object.entries(globals)) {
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  }
  const winProps = win as unknown as Record<string, unknown>;
  for (const key of Object.getOwnPropertyNames(win)) {
    if (!(key in globalThis)) {
      Object.defineProperty(globalThis, key, { value: winProps[key], configurable: true, writable: true });
    }
  }
}

function item(patch: Partial<EntradaPatioFilaItem> = {}): EntradaPatioFilaItem {
  return {
    id: "entrada-1",
    ibcId: "ibc-1",
    identificador: "HMH00008",
    origem: "RETORNO",
    abertoEm: "2026-12-01T19:35:00.000Z",
    motivoInaptidao: "AGUARDANDO_INSPECAO",
    checklists: [],
    escolha: "vincular",
    sugestaoChecklistModeloId: "soda",
    opcoesChecklist: [
      { checklistModeloId: "soda", nome: "Checklist Soda" },
      { checklistModeloId: "estrutura", nome: "Estrutural" },
    ],
    ...patch,
  };
}

describe("EntradaPatioCard — vínculo do checklist de entrada", () => {
  let rtl: Rtl;
  let EntradaPatioCard: typeof EntradaPatioCardType;
  let ChegaramAMaisEntradaCard: typeof ChegaramAMaisEntradaCardType;
  let StageTrocaCard: typeof StageTrocaCardType;

  before(async () => {
    installDomGlobals();
    rtl = await import("@testing-library/react");
    EntradaPatioCard = (await import("./EntradaPatioCard")).default;
    ChegaramAMaisEntradaCard = (await import("./ChegaramAMaisEntradaCard")).default;
    StageTrocaCard = (await import("./StageTrocaCard")).default;
  });

  afterEach(() => {
    rtl.cleanup();
  });

  after(() => {
    dom.window.close();
  });

  function renderCard(entrada: EntradaPatioFilaItem, onVincular: (checklistModeloId: string) => void) {
    return rtl.render(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(EntradaPatioCard, {
          item: entrada,
          concluindo: false,
          onInspecionar: () => undefined,
          onConcluir: () => undefined,
          onVincular,
        }),
      ),
    );
  }

  it("com vincular mostra o seletor e só chama o comando ao confirmar", () => {
    const chamadas: string[] = [];
    const view = renderCard(item(), (checklistModeloId) => {
      chamadas.push(checklistModeloId);
    });

    const seletor = view.getByRole("combobox", { name: "Checklist de entrada" });
    assert.equal((seletor as HTMLSelectElement).value, "soda");
    assert.deepEqual(chamadas, []);

    rtl.fireEvent.click(view.getByRole("button", { name: "Vincular" }));

    assert.deepEqual(chamadas, ["soda"]);
  });

  it("com substituir mostra o checklist vinculado e confirma o comando", () => {
    const chamadas: string[] = [];
    const view = renderCard(
      item({
        escolha: "substituir",
        sugestaoChecklistModeloId: "soda",
        checklists: [{ checklistModeloId: "estrutura", nome: "Estrutural", inspecionada: false }],
        opcoesChecklist: [
          { checklistModeloId: "soda", nome: "Checklist Soda" },
          { checklistModeloId: "estrutura", nome: "Estrutural" },
        ],
      }),
      (checklistModeloId) => {
        chamadas.push(checklistModeloId);
      },
    );

    const seletor = view.getByRole("combobox", { name: "Checklist de entrada" });
    assert.equal((seletor as HTMLSelectElement).value, "estrutura");
    assert.deepEqual(chamadas, []);

    rtl.fireEvent.click(view.getByRole("button", { name: "Vincular" }));

    assert.deepEqual(chamadas, ["estrutura"]);
  });

  it("com substituir mostra o seletor e a linha pendente no mesmo card", () => {
    const view = renderCard(
      item({
        escolha: "substituir",
        sugestaoChecklistModeloId: "soda",
        checklists: [{ checklistModeloId: "estrutura", nome: "Estrutural", inspecionada: false }],
      }),
      () => undefined,
    );

    const lista = view.getByRole("list");
    assert.ok(view.getByRole("combobox", { name: "Checklist de entrada" }));
    assert.ok(rtl.within(lista).getByText("Estrutural"));
    assert.ok(rtl.within(lista).getByText("Pendente"));
    assert.ok(view.getByRole("button", { name: "Inspecionar" }));
  });

  it("com vincular e sem checklist não mostra a linha pendente", () => {
    const view = renderCard(item({ escolha: "vincular", checklists: [] }), () => undefined);

    assert.ok(view.getByRole("combobox", { name: "Checklist de entrada" }));
    assert.equal(view.queryByRole("list"), null);
    assert.equal(view.queryByText("Pendente"), null);
    assert.equal(view.queryByText("Inspecionado"), null);
  });

  it("com substituir e sem operação não mostra o seletor", () => {
    const view = rtl.render(
      React.createElement(EntradaPatioCard, {
        item: item({
          escolha: "substituir",
          sugestaoChecklistModeloId: null,
          checklists: [{ checklistModeloId: "estrutura", nome: "Estrutural", inspecionada: false }],
          opcoesChecklist: [{ checklistModeloId: "estrutura", nome: "Estrutural" }],
        }),
        concluindo: false,
        operacao: false,
        onInspecionar: () => undefined,
        onConcluir: () => undefined,
        onVincular: () => {
          throw new Error("sem operação não chama o comando");
        },
      }),
    );

    assert.equal(view.queryByRole("combobox", { name: "Checklist de entrada" }), null);
    assert.equal(view.queryByRole("button", { name: "Vincular" }), null);
    assert.ok(view.getByText("Estrutural"));
  });

  it("com nenhuma não mostra o seletor", () => {
    const view = renderCard(
      item({
        escolha: "nenhuma",
        sugestaoChecklistModeloId: null,
        opcoesChecklist: [],
        checklists: [{ checklistModeloId: "soda", nome: "Checklist Soda", inspecionada: false }],
      }),
      () => {
        throw new Error("nenhuma não chama o comando");
      },
    );

    assert.equal(view.queryByRole("combobox", { name: "Checklist de entrada" }), null);
    assert.equal(view.queryByRole("button", { name: "Vincular" }), null);
    assert.ok(view.getByText("Checklist Soda"));
    assert.ok(view.getByText("Pendente"));
  });

  it("sem checklist elegível aponta o cadastro e não envia o comando", () => {
    const view = renderCard(
      item({ sugestaoChecklistModeloId: null, opcoesChecklist: [] }),
      () => {
        throw new Error("catálogo vazio não chama o comando");
      },
    );

    const link = view.getByRole("link", { name: "Cadastre o checklist na gestão de checklists" });
    assert.equal(link.getAttribute("href"), "/gestao-ibc/checklists");
    assert.equal(view.queryByRole("combobox", { name: "Checklist de entrada" }), null);
    assert.equal(view.queryByRole("button", { name: "Vincular" }), null);
    assert.equal(view.queryByRole("list"), null);
    assert.equal(view.queryByText("Pendente"), null);
  });

  it("o card anônimo não mostra o seletor", async () => {
    const fetchOriginal = globalThis.fetch;
    globalThis.fetch = async () =>
      new Response(JSON.stringify([]), { status: 200, headers: { "content-type": "application/json" } });
    try {
      const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      const view = rtl.render(
        React.createElement(
          QueryClientProvider,
          { client },
          React.createElement(
            "div",
            null,
            React.createElement(ChegaramAMaisEntradaCard, { cardId: "card-1", codCar: 384, ordem: 0 }),
            React.createElement(StageTrocaCard, {
              stage: {
                id: "stage-1",
                codCar: 384,
                identificadorFicou: null,
                cliente: null,
                codCli: null,
                numPed: null,
                origem: "TROCA",
                sugestoes: [],
              },
            }),
          ),
        ),
      );

      assert.ok(view.getByRole("heading", { name: "Chegaram a mais" }));
      assert.ok(view.getByRole("heading", { name: "Stage de troca" }));
      assert.equal(view.queryByRole("combobox", { name: "Checklist de entrada" }), null);
      assert.equal(view.queryByRole("button", { name: "Vincular" }), null);
    } finally {
      globalThis.fetch = fetchOriginal;
    }
  });
});
