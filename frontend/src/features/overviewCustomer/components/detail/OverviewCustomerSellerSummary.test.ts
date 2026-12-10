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
  tendencia: {
    pct: 20,
    label: "subindo" as const,
    series12m: [0, 0, 100, 150, 200, 250, 300, 350, 400, 450, 500, 550],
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

  it("renders the tendência signal with its sparkline when subindo", () => {
    const markup = renderToStaticMarkup(
      React.createElement(OverviewCustomerSellerSummary, baseProps),
    );

    assert.match(markup, /Tend/); // "Tendência"
    assert.match(markup, /\+20,00%/);
    // success tone -> primary accent on the value
    assert.match(markup, /text-primary/);
    // minimal recharts sparkline surface
    assert.match(markup, /recharts-surface/);
  });

  it("colors a caindo tendência as danger", () => {
    const markup = renderToStaticMarkup(
      React.createElement(OverviewCustomerSellerSummary, {
        ...baseProps,
        recencia: { daysSinceLastPurchase: 5, purchaseFrequencyDays: 30 },
        tendencia: {
          pct: -25,
          label: "caindo" as const,
          series12m: [500, 450, 400, 350, 300, 250, 200, 150, 100, 50, 25, 10],
        },
      }),
    );

    assert.match(markup, /-25,00%/);
    assert.match(markup, /text-destructive/);
  });

  it("renders a neutral estável tendência without a numeric delta", () => {
    const markup = renderToStaticMarkup(
      React.createElement(OverviewCustomerSellerSummary, {
        ...baseProps,
        tendencia: { pct: null, label: "estavel" as const, series12m: [] },
      }),
    );

    assert.match(markup, /Est[aá]vel/);
  });
});
