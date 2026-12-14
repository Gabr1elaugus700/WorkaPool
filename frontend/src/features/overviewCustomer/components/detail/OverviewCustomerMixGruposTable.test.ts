import React from "react";
import assert from "node:assert/strict";
import { after, afterEach, before, describe, it } from "node:test";
import { JSDOM } from "jsdom";
import { renderToStaticMarkup } from "react-dom/server";
import { OverviewCustomerMixGruposTable } from "./OverviewCustomerMixGruposTable";

type Rtl = typeof import("@testing-library/react");

const sampleGroup = {
  groupCode: "G01",
  groupName: "ACIDOS",
  quantity: 40,
  volume: 40,
  revenue: 1000,
  averagePrice: 25,
  marginPercentWeightedByRevenue: 46,
  lastPurchaseAt: "2024-06-15",
  revenueShare: 87.34,
  derivacoes: [],
};

const groupWithDerivacoes = {
  ...sampleGroup,
  derivacoes: [
    {
      derivationCode: "5",
      quantity: 30,
      volume: 30,
      revenue: 900,
      averagePrice: 30,
      marginPercentWeightedByRevenue: 50,
      lastPurchaseAt: "2024-06-15",
      revenueShareInGroup: 90,
    },
    {
      derivationCode: "25C",
      quantity: 10,
      volume: 10,
      revenue: 100,
      averagePrice: 10,
      marginPercentWeightedByRevenue: 10,
      lastPurchaseAt: "2024-03-01",
      revenueShareInGroup: 10,
    },
  ],
};

// ---------------------------------------------------------------------------
// Static (renderToStaticMarkup) assertions: pure rendering that does not depend
// on the search→expand effect (which only runs in a live DOM).
// ---------------------------------------------------------------------------
describe("OverviewCustomerMixGruposTable (markup)", () => {
  it("renders a group row with its name, code and aggregated figures", () => {
    const markup = renderToStaticMarkup(
      React.createElement(OverviewCustomerMixGruposTable, {
        rows: [sampleGroup],
        searchTerm: "",
      }),
    );

    assert.match(markup, /ACIDOS/);
    assert.match(markup, /G01/);
    assert.match(markup, /R\$\s*1\.000,00/);
    assert.match(markup, /87,34%/);
    assert.match(markup, /2024-06-15/);
    assert.match(markup, /Mix/i);
  });

  it("filters rows by grupo name or code", () => {
    const markup = renderToStaticMarkup(
      React.createElement(OverviewCustomerMixGruposTable, {
        rows: [
          sampleGroup,
          { ...sampleGroup, groupCode: "G02", groupName: "BASES" },
        ],
        searchTerm: "BASES",
      }),
    );

    assert.match(markup, /BASES/);
    assert.doesNotMatch(markup, /ACIDOS/);
  });

  it("shows an empty message when the search has no match", () => {
    const markup = renderToStaticMarkup(
      React.createElement(OverviewCustomerMixGruposTable, {
        rows: [sampleGroup],
        searchTerm: "inexistente",
      }),
    );

    assert.match(markup, /Nenhum grupo corresponde à busca/i);
  });

  it("does not match by an internal product code (codpro stays out of search)", () => {
    const markup = renderToStaticMarkup(
      React.createElement(OverviewCustomerMixGruposTable, {
        rows: [groupWithDerivacoes],
        // 101072 is a codpro — never part of the tree's data, so no match
        searchTerm: "101072",
      }),
    );

    assert.match(markup, /Nenhum grupo corresponde à busca/i);
  });

  it("starts fully collapsed: a group with packagings renders a collapsed toggle and hides its derivações", () => {
    const markup = renderToStaticMarkup(
      React.createElement(OverviewCustomerMixGruposTable, {
        rows: [groupWithDerivacoes],
        searchTerm: "",
      }),
    );

    assert.match(markup, /aria-expanded="false"/);
    assert.doesNotMatch(markup, /Derivação 5/);
    assert.doesNotMatch(markup, /Derivação 25C/);
  });

  it("renders no toggle for a group without packagings", () => {
    const markup = renderToStaticMarkup(
      React.createElement(OverviewCustomerMixGruposTable, {
        rows: [sampleGroup],
        searchTerm: "",
      }),
    );

    assert.doesNotMatch(markup, /aria-expanded/);
  });
});

// ---------------------------------------------------------------------------
// Interactive (JSDOM) assertions: the search↔expand↔toggle state machine. The
// auto-expand/collapse behaviour is driven by an effect, so it needs a live DOM.
// ---------------------------------------------------------------------------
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

describe("OverviewCustomerMixGruposTable — busca, expandir e recolher", () => {
  let rtl: Rtl;
  let Table: typeof OverviewCustomerMixGruposTable;

  before(async () => {
    installDomGlobals();
    rtl = await import("@testing-library/react");
    Table = (await import("./OverviewCustomerMixGruposTable")).OverviewCustomerMixGruposTable;
  });

  afterEach(() => rtl.cleanup());
  after(() => dom.window.close());

  function render(searchTerm: string) {
    return rtl.render(
      React.createElement(Table, { rows: [groupWithDerivacoes], searchTerm }),
    );
  }

  function toggle(view: ReturnType<typeof render>): HTMLElement {
    return view.getByRole("button", { name: /embalagens do grupo ACIDOS/ });
  }

  function isExpanded(view: ReturnType<typeof render>): boolean {
    return toggle(view).getAttribute("aria-expanded") === "true";
  }

  it("starts collapsed by default", () => {
    const view = render("");

    assert.equal(isExpanded(view), false);
    assert.equal(view.queryByText("Derivação 5"), null);
  });

  it("expands then collapses a group when its toggle is clicked", () => {
    const view = render("");

    rtl.fireEvent.click(toggle(view));
    assert.equal(isExpanded(view), true);
    assert.ok(view.getByText("Derivação 5"));

    rtl.fireEvent.click(toggle(view));
    assert.equal(isExpanded(view), false);
    assert.equal(view.queryByText("Derivação 5"), null);
  });

  it("auto-expands a group matched by a search term and reveals its derivação", () => {
    const view = render("ACIDOS");

    assert.equal(isExpanded(view), true);
    assert.ok(view.getByText("Derivação 5"));
  });

  it("auto-expands a group matched by a packaging codder, keeping 25 distinct from 25C", () => {
    const view = render("25C");

    assert.equal(isExpanded(view), true);
    assert.ok(view.getByText("Derivação 25C"));
    assert.equal(view.queryByText("Derivação 5"), null);
  });

  it("matches '25' by substring, revealing both 25 and 25C but not an unrelated codder", () => {
    const groupWith25 = {
      ...groupWithDerivacoes,
      derivacoes: [
        {
          derivationCode: "25",
          quantity: 20,
          volume: 20,
          revenue: 500,
          averagePrice: 25,
          marginPercentWeightedByRevenue: 40,
          lastPurchaseAt: "2024-05-01",
          revenueShareInGroup: 50,
        },
        ...groupWithDerivacoes.derivacoes,
      ],
    };

    // "25" is a substring of both "25" and "25C" (but not "5"): the wiring must
    // reveal both derivações, matching the util's contract.
    const hit = rtl.render(
      React.createElement(Table, { rows: [groupWith25], searchTerm: "25" }),
    );
    assert.equal(
      hit.getByRole("button", { name: /embalagens do grupo ACIDOS/ })
        .getAttribute("aria-expanded"),
      "true",
    );
    assert.ok(hit.getByText("Derivação 25"));
    assert.ok(hit.getByText("Derivação 25C"));
    assert.equal(hit.queryByText("Derivação 5"), null);
    rtl.cleanup();

    // A term that is not a substring of any codder must not drag 25C in alone.
    const miss = rtl.render(
      React.createElement(Table, { rows: [groupWith25], searchTerm: "26" }),
    );
    assert.equal(miss.queryByText("Derivação 25C"), null);
    assert.match(miss.container.textContent ?? "", /Nenhum grupo corresponde à busca/i);
  });

  it("lets the toggle collapse a matched group during an active search", () => {
    const view = render("ACIDOS");

    assert.equal(isExpanded(view), true);
    rtl.fireEvent.click(toggle(view));
    assert.equal(isExpanded(view), false);
    assert.equal(view.queryByText("Derivação 5"), null);
  });

  it("returns to the fully collapsed state when the term is cleared after a manual expand", () => {
    const view = render("");

    // manual expand
    rtl.fireEvent.click(toggle(view));
    assert.equal(isExpanded(view), true);

    // typing a term keeps it expanded (matched)
    view.rerender(
      React.createElement(Table, { rows: [groupWithDerivacoes], searchTerm: "ACIDOS" }),
    );
    assert.equal(isExpanded(view), true);

    // clearing the term collapses the whole tree again
    view.rerender(
      React.createElement(Table, { rows: [groupWithDerivacoes], searchTerm: "" }),
    );
    assert.equal(isExpanded(view), false);
    assert.equal(view.queryByText("Derivação 5"), null);
  });
});
