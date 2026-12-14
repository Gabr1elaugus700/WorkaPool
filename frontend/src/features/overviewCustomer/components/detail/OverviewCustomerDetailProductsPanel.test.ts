import React from "react";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { OverviewCustomerDetailProductsPanel } from "./OverviewCustomerDetailProductsPanel";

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

describe("OverviewCustomerDetailProductsPanel", () => {
  it("renders loading, empty, error and loaded states for the group mix", () => {
    const loading = renderToStaticMarkup(
      React.createElement(OverviewCustomerDetailProductsPanel, {
        groups: [],
        isLoading: true,
        isError: false,
      }),
    );
    assert.match(loading, /Carregando mix por grupo/i);

    const empty = renderToStaticMarkup(
      React.createElement(OverviewCustomerDetailProductsPanel, {
        groups: [],
        isLoading: false,
        isError: false,
      }),
    );
    assert.match(empty, /Nenhum grupo de produto disponível/i);

    const error = renderToStaticMarkup(
      React.createElement(OverviewCustomerDetailProductsPanel, {
        groups: [],
        isLoading: false,
        isError: true,
      }),
    );
    assert.match(error, /Não foi possível carregar o mix por grupo/i);

    const loaded = renderToStaticMarkup(
      React.createElement(OverviewCustomerDetailProductsPanel, {
        groups: [sampleGroup],
        isLoading: false,
        isError: false,
      }),
    );
    assert.match(loaded, /Mix por grupo \(1\)/i);
    assert.match(loaded, /Buscar por grupo ou código/i);
    assert.match(loaded, /ACIDOS/);
    assert.match(loaded, /Posição da última sincronização/i);
  });

  it("renders the 'Deixou de comprar' list with a tempo parado column", () => {
    const markup = renderToStaticMarkup(
      React.createElement(OverviewCustomerDetailProductsPanel, {
        groups: [sampleGroup],
        isLoading: false,
        isError: false,
        stoppedRows: [
          {
            productCode: "S1",
            productName: "Produto Parado",
            faturamentoHistorico: 500,
            cicloSku: 31,
            diasParado: 45,
            ultimaCompra: "2026-10-01",
          },
        ],
        isStoppedLoading: false,
        isStoppedError: false,
      }),
    );

    assert.match(markup, /Deixou de comprar \(1\)/i);
    assert.match(markup, /Tempo parado/i);
    assert.match(markup, /Produto Parado/);
    assert.match(markup, /45 dias/);
  });
});
