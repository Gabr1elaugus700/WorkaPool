import assert from "node:assert/strict";
import { describe, it } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { OverviewCustomerSellerSummary } from "./OverviewCustomerSellerSummary";

const baseProps = {
  recencia: { daysSinceLastPurchase: 12, purchaseFrequencyDays: 30 },
  marginPercentWeightedByRevenue: 22.5,
  topMix: [
    { productCode: "P1", productName: "Produto Um", revenueShare: 50 },
    { productCode: "P2", productName: "Produto Dois", revenueShare: 25 },
    { productCode: "P3", productName: "Produto Tres", revenueShare: 15 },
  ],
  stoppedProducts: {
    count: 2,
    top3: [
      {
        productCode: "S1",
        productName: "Parado Um",
        faturamentoHistorico: 300,
        cicloSku: 31,
        diasParado: 45,
        ultimaCompra: "2026-10-01",
      },
      {
        productCode: "S2",
        productName: "Parado Dois",
        faturamentoHistorico: 120,
        cicloSku: 20,
        diasParado: 38,
        ultimaCompra: "2026-10-20",
      },
    ],
  },
};

describe("OverviewCustomerSellerSummary", () => {
  it("renders the block title and the sync-position label on first paint", () => {
    const markup = renderToStaticMarkup(
      React.createElement(OverviewCustomerSellerSummary, baseProps),
    );

    assert.match(markup, /Resumo pro vendedor/);
    assert.match(markup, /posição da última sincronização/);
  });

  it("renders the recência and margem ponderada signals", () => {
    const markup = renderToStaticMarkup(
      React.createElement(OverviewCustomerSellerSummary, baseProps),
    );

    assert.match(markup, /Recência/);
    assert.match(markup, /12 dias/);
    assert.match(markup, /Margem ponderada/);
    assert.match(markup, /22,50%/);
  });

  it("colors recência by the ciclo threshold", () => {
    const success = renderToStaticMarkup(
      React.createElement(OverviewCustomerSellerSummary, baseProps),
    );
    assert.match(success, /text-primary/);

    const danger = renderToStaticMarkup(
      React.createElement(OverviewCustomerSellerSummary, {
        ...baseProps,
        recencia: { daysSinceLastPurchase: 120, purchaseFrequencyDays: 30 },
      }),
    );
    assert.match(danger, /text-destructive/);
  });

  it("lists the top 3 mix products with their revenue share", () => {
    const markup = renderToStaticMarkup(
      React.createElement(OverviewCustomerSellerSummary, baseProps),
    );

    assert.match(markup, /Produto Um/);
    assert.match(markup, /Produto Dois/);
    assert.match(markup, /Produto Tres/);
    assert.match(markup, /50,00%/);
  });

  it("links to the Produtos & Mix tab", () => {
    let clicked = false;
    const markup = renderToStaticMarkup(
      React.createElement(OverviewCustomerSellerSummary, {
        ...baseProps,
        onViewProducts: () => {
          clicked = true;
        },
      }),
    );

    assert.match(markup, /Produtos &amp; Mix/);
    assert.strictEqual(clicked, false);
  });

  it("renders the 'N parados' signal and the stopped-products teaser with a warning tone", () => {
    const markup = renderToStaticMarkup(
      React.createElement(OverviewCustomerSellerSummary, baseProps),
    );

    assert.match(markup, /Deixou de comprar/);
    assert.match(markup, /2 parados/);
    assert.match(markup, /text-warning/);
    assert.match(markup, /O que ele parou de comprar/);
    assert.match(markup, /Parado Um/);
    assert.match(markup, /45 dias/);
  });

  it("marks the 'N parados' signal danger from four stopped SKUs", () => {
    const markup = renderToStaticMarkup(
      React.createElement(OverviewCustomerSellerSummary, {
        ...baseProps,
        stoppedProducts: { count: 4, top3: [] },
      }),
    );

    assert.match(markup, /4 parados/);
    assert.match(markup, /text-destructive/);
    assert.match(markup, /Nenhum produto parado/);
  });

  it("degrades gracefully when there is no mix", () => {
    const markup = renderToStaticMarkup(
      React.createElement(OverviewCustomerSellerSummary, {
        ...baseProps,
        topMix: [],
      }),
    );

    assert.match(markup, /Resumo pro vendedor/);
    assert.match(markup, /Sem compras registradas/);
  });
});
