import assert from "node:assert/strict";
import { after, afterEach, before, beforeEach, describe, it } from "node:test";
import { JSDOM } from "jsdom";
import React, { useState, type ComponentType } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { AuthProvider } from "@/auth/AuthContext";
import type CargaIbcCardType from "./CargaIbcCard";
import type { CargaAguardandoEntradaListItemDTO } from "../types/ibcExpedicao.types";
import type ExpedicaoIbcEntradaDialogType from "./ExpedicaoIbcEntradaDialog";

type Rtl = typeof import("@testing-library/react");

const CARGA: CargaAguardandoEntradaListItemDTO = {
  codCar: 384,
  destino: "Teste - Dezembro",
  situacao: "FECHADA",
  previsaoSaida: "2026-12-05T00:00:00.000Z",
  viagemFechadaEm: "2026-12-01T18:40:00.000Z",
  quantidadeIbcs: 1,
  entradas: [
    {
      id: "entrada-1",
      ibcId: "ibc-1",
      identificador: "HMH00008",
      origem: "RETORNO",
      abertoEm: "2026-12-01T19:35:00.000Z",
      motivoInaptidao: "AGUARDANDO_INSPECAO",
      checklists: [],
    },
  ],
};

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
    ResizeObserver: class {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    },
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

function client(): QueryClient {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity }, mutations: { retry: false } },
  });
  queryClient.setQueryData(["ibc", "checklist-vinculos", "ibc-1"], []);
  queryClient.setQueryData(["ibc", "checklists"], []);
  return queryClient;
}

describe("ExpedicaoIbcEntradaDialog — inspecionar sem fechar a entrada", () => {
  let rtl: Rtl;
  let ExpedicaoIbcEntradaDialog: typeof ExpedicaoIbcEntradaDialogType;
  let CargaIbcCard: typeof CargaIbcCardType;

  before(async () => {
    installDomGlobals();
    rtl = await import("@testing-library/react");
    ExpedicaoIbcEntradaDialog = (await import("./ExpedicaoIbcEntradaDialog")).default;
    CargaIbcCard = (await import("./CargaIbcCard")).default;
  });

  beforeEach(() => {
    localStorage.setItem("token", tokenDoPapel("ALMOX"));
  });

  afterEach(() => {
    rtl.cleanup();
    localStorage.removeItem("token");
  });

  after(() => {
    dom.window.close();
  });

  function Tela(): React.ReactElement {
    const [aberta, setAberta] = useState(true);
    if (!aberta) return React.createElement("p", null, "painel-fechado");
    return React.createElement(ExpedicaoIbcEntradaDialog, {
      carga: CARGA,
      onClose: () => setAberta(false),
    });
  }

  function render() {
    const Componente: ComponentType = Tela;
    return rtl.render(
      React.createElement(
        AuthProvider,
        null,
        React.createElement(QueryClientProvider, { client: client() }, React.createElement(Componente)),
      ),
    );
  }

  it("Inspecionar abre o painel e mantém o diálogo de Entrada no pátio", async () => {
    const view = render();

    rtl.fireEvent.click(view.getByRole("button", { name: "Inspecionar" }));

    await view.findByRole("heading", { name: "Inspecionar HMH00008" });
    const entrada = view.getByRole("heading", { name: "Entrada no pátio", hidden: true });
    assert.equal(entrada.closest("[role=dialog]")?.getAttribute("data-state"), "open");
    assert.equal(view.getAllByRole("dialog", { hidden: true }).length, 2);
    assert.equal(view.queryByText("painel-fechado"), null);
  });

  it("Cancelar a inspeção devolve ao diálogo de entrada", async () => {
    const view = render();

    rtl.fireEvent.click(view.getByRole("button", { name: "Inspecionar" }));
    await view.findByRole("heading", { name: "Inspecionar HMH00008" });
    rtl.fireEvent.click(view.getByRole("button", { name: "Cancelar" }));

    await rtl.waitFor(() => assert.equal(view.queryByRole("heading", { name: "Inspecionar HMH00008" }), null));
    assert.ok(view.getByRole("heading", { name: "Entrada no pátio" }));
    assert.equal(view.queryByText("painel-fechado"), null);
  });

  it("a inspeção da entrada não oferece checklist avulso", async () => {
    const queryClient = client();
    queryClient.setQueryData(["ibc", "checklist-vinculos", "ibc-1"], [
      {
        checklistModeloId: "avulso",
        nome: "Checklist avulso",
        ativo: true,
        vinculadoEm: "2026-12-01T00:00:00.000Z",
        vinculadoPor: { id: "u1", nome: "Ana" },
      },
    ]);
    const view = rtl.render(
      React.createElement(
        AuthProvider,
        null,
        React.createElement(
          QueryClientProvider,
          { client: queryClient },
          React.createElement(ExpedicaoIbcEntradaDialog, { carga: CARGA, onClose: () => undefined }),
        ),
      ),
    );

    rtl.fireEvent.click(view.getByRole("button", { name: "Inspecionar" }));
    await view.findByRole("heading", { name: "Inspecionar HMH00008" });
    assert.match(view.baseElement.textContent ?? "", /Nenhum checklist de Entrada no pátio/);
    assert.equal(view.queryByText("Checklist avulso"), null);
  });

  it("Escape no diálogo de entrada, sem inspeção, fecha o painel", async () => {
    const view = render();

    rtl.fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });

    await view.findByText("painel-fechado");
    assert.equal(view.queryByRole("heading", { name: "Entrada no pátio" }), null);
  });

  it("mostra os cards anônimos de Chegaram a mais e mantém a Troca futura no stage", async () => {
    const carga: CargaAguardandoEntradaListItemDTO = {
      ...CARGA,
      entradas: [],
      quantidadeIbcs: 3,
      stages: [{
        id: "stage-1",
        codCar: 384,
        identificadorFicou: "HMH00001",
        cliente: "Beta",
        codCli: "2",
        numPed: "10",
        origem: "TROCA",
        sugestoes: [],
      }],
      chegaramAMais: [
        { id: "card-1", ordem: 0, criadoEm: "2026-12-01T19:10:00.000Z" },
        { id: "card-2", ordem: 1, criadoEm: "2026-12-01T19:10:00.000Z" },
      ],
    };
    const fetchOriginal = globalThis.fetch;
    globalThis.fetch = async () => new Response(JSON.stringify([]), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
    try {
      const view = rtl.render(
        React.createElement(
          AuthProvider,
          null,
          React.createElement(
            QueryClientProvider,
            { client: client() },
            React.createElement(ExpedicaoIbcEntradaDialog, { carga, onClose: () => undefined }),
          ),
        ),
      );
      assert.equal(view.getAllByRole("heading", { name: "Chegaram a mais" }).length, 2);
      assert.equal(view.getAllByText("Data limite de uso").length, 2);
      assert.equal(view.getAllByRole("button", { name: "Cadastrar IBC" }).length, 2);
      assert.equal(view.queryByRole("heading", { name: /dívida|abertura/i }), null);
      assert.ok(view.getByRole("heading", { name: "Stage · ficou HMH00001" }));
      assert.equal(view.queryByRole("heading", { name: "Stage de troca" }), null);
      const cadastrarStage = view.getAllByRole("button").filter((button) => button.textContent === "Cadastrar");
      assert.equal(cadastrarStage.length, 1);
      assert.equal(view.queryByRole("button", { name: "Inspecionar" }), null);
    } finally {
      globalThis.fetch = fetchOriginal;
    }
  });

  it("o diálogo de entrada não oferece Voltar para em viagem", async () => {
    const fetchOriginal = globalThis.fetch;
    globalThis.fetch = async () => new Response(JSON.stringify([]), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
    try {
      localStorage.setItem("token", tokenDoPapel("ADMIN"));
      const admin = render();
      await admin.findByRole("button", { name: "Inspecionar" });
      assert.ok(admin.getByRole("button", { name: "Concluir entrada" }));
      assert.equal(admin.queryByRole("button", { name: "Voltar para em viagem" }), null);
      assert.equal(admin.queryByRole("button", { name: "Cancelar inspeção e entrada" }), null);

      rtl.cleanup();
      localStorage.setItem("token", tokenDoPapel("ALMOX"));
      const almox = render();
      await almox.findByRole("button", { name: "Inspecionar" });
      assert.equal(almox.queryByRole("button", { name: "Voltar para em viagem" }), null);
      assert.equal(almox.queryByRole("button", { name: "Cancelar inspeção e entrada" }), null);
    } finally {
      globalThis.fetch = fetchOriginal;
      localStorage.removeItem("token");
    }
  });

  it("GERENTE_DPTO não inspeciona nem conclui a entrada neste diálogo", async () => {
    const carga: CargaAguardandoEntradaListItemDTO = {
      ...CARGA,
      quantidadeIbcs: 2,
      entradas: [
        CARGA.entradas[0],
        {
          ...CARGA.entradas[0],
          id: "entrada-2",
          ibcId: "ibc-2",
          identificador: "HMH00009",
        },
      ],
    };
    const fetchOriginal = globalThis.fetch;
    globalThis.fetch = async () => new Response(JSON.stringify([]), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
    try {
      localStorage.setItem("token", tokenDoPapel("GERENTE_DPTO"));
      const gerente = rtl.render(
        React.createElement(
          AuthProvider,
          null,
          React.createElement(
            QueryClientProvider,
            { client: client() },
            React.createElement(ExpedicaoIbcEntradaDialog, { carga, onClose: () => undefined }),
          ),
        ),
      );
      gerente.getByRole("heading", { name: "Entrada no pátio" });
      assert.equal(gerente.queryByRole("button", { name: "Inspecionar" }), null);
      assert.equal(gerente.queryByRole("button", { name: "Concluir entrada" }), null);
      assert.equal(gerente.queryByRole("button", { name: "Voltar para em viagem" }), null);

      rtl.cleanup();
      localStorage.setItem("token", tokenDoPapel("ALMOX"));
      const almox = rtl.render(
        React.createElement(
          AuthProvider,
          null,
          React.createElement(
            QueryClientProvider,
            { client: client() },
            React.createElement(ExpedicaoIbcEntradaDialog, { carga, onClose: () => undefined }),
          ),
        ),
      );
      await almox.findAllByRole("button", { name: "Inspecionar" });
      assert.equal(almox.getAllByRole("button", { name: "Inspecionar" }).length, 2);
      assert.equal(almox.getAllByRole("button", { name: "Concluir entrada" }).length, 2);
    } finally {
      globalThis.fetch = fetchOriginal;
      localStorage.removeItem("token");
    }
  });

  it("o card pede confirmação duas vezes antes de cancelar inspeção e entrada", async () => {
    const chamadas: { url: string; method: string; body: string }[] = [];
    const fetchOriginal = globalThis.fetch;
    globalThis.fetch = async (input, init) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      chamadas.push({ url, method: init?.method ?? "GET", body: typeof init?.body === "string" ? init.body : "" });
      return new Response(JSON.stringify({ codCar: 384, expedicaoIbcId: "exp-1" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    };
    try {
      const view = rtl.render(
        React.createElement(
          MemoryRouter,
          null,
          React.createElement(
            QueryClientProvider,
            { client: client() },
            React.createElement(CargaIbcCard, { variant: "entrada", item: CARGA, podeReabrirViagem: true }),
          ),
        ),
      );
      const cancelar = view.getByRole("button", { name: "Cancelar inspeção e entrada" });
      assert.ok(view.getByRole("button", { name: "Voltar para em viagem" }));
      assert.notEqual(cancelar, view.getByRole("button", { name: "Voltar para em viagem" }));
      rtl.fireEvent.click(cancelar);
      await view.findByText("A inspeção e a entrada deste fechamento serão desfeitas. A viagem continua fechada.");
      rtl.fireEvent.click(view.getByRole("button", { name: "Continuar" }));
      await view.findByText("Confirme outra vez para desfazer a inspeção e a entrada. A carga não volta para Em viagem.");
      assert.equal(chamadas.some((chamada) => chamada.method === "POST"), false);
      rtl.fireEvent.click(view.getByRole("button", { name: "Confirmar cancelamento" }));
      await rtl.waitFor(() => {
        const post = chamadas.find((chamada) => (
          chamada.method === "POST" && chamada.url.includes("/api/ibc/expedicoes/384/cancelar-inspecao-entrada")
        ));
        assert.ok(post);
        assert.equal(post?.body, JSON.stringify({ confirmado: true }));
      });
      assert.equal(chamadas.filter((chamada) => chamada.method === "POST").length, 1);
    } finally {
      globalThis.fetch = fetchOriginal;
    }
  });

  it("a seta do card confirma e reabre a viagem uma vez", async () => {
    const chamadas: { url: string; method: string }[] = [];
    const fetchOriginal = globalThis.fetch;
    globalThis.fetch = async (input, init) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      chamadas.push({ url, method: init?.method ?? "GET" });
      return new Response(JSON.stringify({ codCar: 384, expedicaoIbcId: "exp-1" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    };
    try {
      const view = rtl.render(
        React.createElement(
          MemoryRouter,
          null,
          React.createElement(
            QueryClientProvider,
            { client: client() },
            React.createElement(CargaIbcCard, { variant: "entrada", item: CARGA, podeReabrirViagem: true }),
          ),
        ),
      );
      const seta = view.getByRole("button", { name: "Voltar para em viagem" });
      assert.equal(view.getAllByRole("button", { name: "Voltar para em viagem" }).length, 1);
      rtl.fireEvent.click(seta);
      await view.findByText("A viagem volta para Em viagem. As entradas pendentes são canceladas e a conciliação pode ser corrigida.");
      rtl.fireEvent.click(view.getByRole("button", { name: "Confirmar" }));
      await rtl.waitFor(() => {
        assert.ok(chamadas.some((chamada) => (
          chamada.method === "POST" && chamada.url.includes("/api/ibc/expedicoes/384/reabrir-viagem")
        )));
      });
    } finally {
      globalThis.fetch = fetchOriginal;
    }
  });

  it("esconde Inspecionar e Concluir entrada de quem não opera a entrada", async () => {
    const fetchOriginal = globalThis.fetch;
    globalThis.fetch = async () => new Response(JSON.stringify([]), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
    try {
      localStorage.setItem("token", tokenDoPapel("LOGISTICA"));
      const logistica = render();
      logistica.getByRole("heading", { name: "Entrada no pátio" });
      assert.equal(logistica.queryByRole("button", { name: "Inspecionar" }), null);
      assert.equal(logistica.queryByRole("button", { name: "Concluir entrada" }), null);
    } finally {
      globalThis.fetch = fetchOriginal;
      localStorage.removeItem("token");
    }
  });
});

function tokenDoPapel(role: string): string {
  const header = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({
    id: "user-1",
    role,
    codRep: 1,
    exp: Math.floor(Date.now() / 1000) + 60 * 60,
  })).toString("base64url");
  return `${header}.${payload}.sig`;
}
