import React from "react";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { OverviewCustomerMixGruposTable } from "./OverviewCustomerMixGruposTable";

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

describe("OverviewCustomerMixGruposTable", () => {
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

  it("starts fully collapsed: a group with packagings renders a collapsed toggle and hides its derivações", () => {
    const markup = renderToStaticMarkup(
      React.createElement(OverviewCustomerMixGruposTable, {
        rows: [groupWithDerivacoes],
        searchTerm: "",
      }),
    );

    // the group row carries an expand toggle, collapsed by default
    assert.match(markup, /aria-expanded="false"/);
    // the derivação (packaging) rows are not rendered while collapsed
    assert.doesNotMatch(markup, /Derivação 5/);
    assert.doesNotMatch(markup, /Derivação 25C/);
  });

  it("reveals all the group's derivações when a search matches the group itself", () => {
    const markup = renderToStaticMarkup(
      React.createElement(OverviewCustomerMixGruposTable, {
        rows: [groupWithDerivacoes],
        // matching the group name keeps every derivação and auto-expands it
        searchTerm: "ACIDOS",
      }),
    );

    assert.match(markup, /aria-expanded="true"/);
    // each packaging is labelled by its own codder (25 != 25C preserved)
    assert.match(markup, /Derivação 5/);
    assert.match(markup, /Derivação 25C/);
    // the derivação Mix% is the share within the group
    assert.match(markup, /90,00%/);
    assert.match(markup, /10,00%/);
  });

  it("shows a pt-BR fallback label for a derivação with an empty codder", () => {
    const markup = renderToStaticMarkup(
      React.createElement(OverviewCustomerMixGruposTable, {
        rows: [
          {
            ...sampleGroup,
            derivacoes: [
              {
                derivationCode: "",
                quantity: 40,
                volume: 40,
                revenue: 1000,
                averagePrice: 25,
                marginPercentWeightedByRevenue: 46,
                lastPurchaseAt: "2024-06-15",
                revenueShareInGroup: 100,
              },
            ],
          },
        ],
        // matching the group name auto-expands it so the derivação renders
        searchTerm: "ACIDOS",
      }),
    );

    assert.match(markup, /Derivação \(sem embalagem\)/);
    // never a trailing "Derivação " with nothing after it
    assert.doesNotMatch(markup, /Derivação <\/div>/);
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

  it("auto-expands a group matched by codder, revealing its derivações without a prop seed", () => {
    const markup = renderToStaticMarkup(
      React.createElement(OverviewCustomerMixGruposTable, {
        rows: [groupWithDerivacoes],
        // searching a packaging code auto-expands the matched group
        searchTerm: "5",
      }),
    );

    assert.match(markup, /aria-expanded="true"/);
    assert.match(markup, /Derivação 5/);
  });

  it("narrows and keeps 25 distinct from 25C when searching by codder", () => {
    const markup = renderToStaticMarkup(
      React.createElement(OverviewCustomerMixGruposTable, {
        rows: [groupWithDerivacoes],
        searchTerm: "25C",
      }),
    );

    assert.match(markup, /aria-expanded="true"/);
    // only the matched packaging shows; the base '5' is narrowed out
    assert.match(markup, /Derivação 25C/);
    assert.doesNotMatch(markup, /Derivação 5\b/);
  });

  it("returns to the collapsed state when the term is cleared", () => {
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
});
