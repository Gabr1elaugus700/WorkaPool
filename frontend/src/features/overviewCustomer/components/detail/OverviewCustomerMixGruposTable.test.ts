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
});
