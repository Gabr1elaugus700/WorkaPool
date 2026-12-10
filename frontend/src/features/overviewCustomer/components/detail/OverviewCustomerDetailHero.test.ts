import assert from "node:assert/strict";
import { describe, it } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { OverviewCustomerDetailHero } from "./OverviewCustomerDetailHero";
import type { OverviewCustomerIdentity } from "../../types/overviewCustomerDetail.types";

const customerFixture: OverviewCustomerIdentity = {
  customerCode: 4821,
  tradeName: "QUIBRAS QUIMICA BRASILEIRA",
  document: "12.345.678/0001-90",
  city: "Curitiba",
  state: "PR",
  segment: "Quimica Brasil",
  registrationDate: "2018-03-15",
  primaryCodRep: 42,
  firstInvoicedPurchaseAt: "2024-01-10",
  lastInvoicedPurchaseAt: "2026-08-01",
  lastLostOrderAt: null,
  lastCommercialMovementAt: "2026-08-01",
  branchIndicator: "CTB",
};

const commercialSignals = {
  purchaseFrequencyDays: 16,
  daysSinceLastPurchase: 9,
};

const billing = {
  revenueLast30Days: 3636032.83,
  volumeLast30Days: 1200,
  revenueLast12Months: 2890110,
  volumeLast12Months: 900,
};

describe("OverviewCustomerDetailHero", () => {
  it("renders identity and billing without the mock health score", () => {
    const markup = renderToStaticMarkup(
      React.createElement(OverviewCustomerDetailHero, {
        customer: customerFixture,
        commercialSignals,
        billing,
      }),
    );

    assert.match(markup, /QUIBRAS QUIMICA BRASILEIRA/);
    assert.match(markup, /Cód: #4821/);
    assert.match(markup, /Curitiba\/PR/);
    assert.match(markup, /CTB/);
    assert.match(markup, /12\.345\.678\/0001-90/);
    assert.match(markup, /QQ/);
    assert.match(markup, /Faturamento · últimos 30 dias/);
    assert.match(markup, /Últimos 12 meses/);
    assert.match(markup, /R\$\s*3\.636\.032,83/);
    assert.match(markup, /R\$\s*2\.890\.110,00/);
    assert.match(markup, /md:flex-row/);

    // The mock health score and its order-count matrix are gone.
    assert.doesNotMatch(markup, /Score de Saúde 360°/);
    assert.doesNotMatch(markup, /Saudável/);
    assert.doesNotMatch(markup, /Indicador em desenvolvimento/);
    assert.doesNotMatch(markup, /Dias desde última compra/);
    assert.doesNotMatch(markup, /Frequência média/);
    assert.doesNotMatch(markup, /Desde Jan\/2024/);
    assert.doesNotMatch(markup, /Últimos 60 dias/);

    const identityIdx = markup.indexOf("QUIBRAS QUIMICA BRASILEIRA");
    const billingIdx = markup.indexOf("Faturamento · últimos 30 dias");
    const footerIdx = markup.indexOf("Vendedor responsável");
    assert.ok(identityIdx >= 0);
    assert.ok(billingIdx > identityIdx);
    assert.ok(footerIdx > billingIdx);
  });

  it("renders the observations icon button right after the trade name when wired", () => {
    const markup = renderToStaticMarkup(
      React.createElement(OverviewCustomerDetailHero, {
        customer: customerFixture,
        commercialSignals,
        billing,
        onOpenObservations: () => undefined,
      }),
    );

    const tradeNameIdx = markup.indexOf("QUIBRAS QUIMICA BRASILEIRA");
    const buttonIdx = markup.indexOf('aria-label="Histórico de observações"');
    const branchIdx = markup.indexOf("Filial:");
    assert.ok(tradeNameIdx >= 0);
    assert.ok(buttonIdx > tradeNameIdx);
    assert.ok(branchIdx > buttonIdx);
    assert.match(markup, /<button type="button"[^>]*aria-label="Histórico de observações"/);
  });

  it("omits the observations icon button when no handler is provided", () => {
    const markup = renderToStaticMarkup(
      React.createElement(OverviewCustomerDetailHero, {
        customer: customerFixture,
        commercialSignals,
        billing,
      }),
    );

    assert.doesNotMatch(markup, /Histórico de observações/);
  });
});
