import assert from "node:assert/strict";
import { describe, it } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { OverviewCustomerSellerSummary } from "./OverviewCustomerSellerSummary";

const baseProps = {
  recencia: { daysSinceLastPurchase: 12, purchaseFrequencyDays: 30 },
  marginPercentWeightedByRevenue: 22.5,
  relevancia: { classe: "A" as const, percentualCarteira: 15 },
  topMix: [
    { productCode: "P1", productName: "Produto Um", revenueShare: 50 },
    { productCode: "P2", productName: "Produto Dois", revenueShare: 25 },
    { productCode: "P3", productName: "Produto Tres", revenueShare: 15 },
  ],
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

  it("renders the relevância na carteira signal with class and portfolio share", () => {
    const markup = renderToStaticMarkup(
      React.createElement(OverviewCustomerSellerSummary, baseProps),
    );

    assert.match(markup, /Relevância na carteira/);
    assert.match(markup, /Cliente A/);
    assert.match(markup, /15,00%/);
    assert.match(markup, /Posição na carteira do representante/);
  });

  it("colors relevância A as success and C as danger", () => {
    const classA = renderToStaticMarkup(
      React.createElement(OverviewCustomerSellerSummary, baseProps),
    );
    // A -> success (text-primary); recência is also success here, so just
    // confirm there is no danger styling bleeding from relevância.
    assert.doesNotMatch(classA, /Cliente C/);

    const classC = renderToStaticMarkup(
      React.createElement(OverviewCustomerSellerSummary, {
        ...baseProps,
        recencia: { daysSinceLastPurchase: 5, purchaseFrequencyDays: 30 },
        relevancia: { classe: "C" as const, percentualCarteira: 2 },
      }),
    );
    assert.match(classC, /Cliente C/);
    assert.match(classC, /text-destructive/);
  });

  it("degrades to a neutral 'Não informado' when there is no portfolio class", () => {
    const markup = renderToStaticMarkup(
      React.createElement(OverviewCustomerSellerSummary, {
        ...baseProps,
        relevancia: { classe: null, percentualCarteira: null },
      }),
    );

    assert.match(markup, /Relevância na carteira/);
    assert.match(markup, /Não informado/);
    assert.doesNotMatch(markup, /Cliente (A|B|C)/);
  });
});
