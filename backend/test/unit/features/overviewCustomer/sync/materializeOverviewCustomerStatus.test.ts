import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { materializeOverviewCustomerStatus } from "../../../../../src/features/overviewCustomer/sync/materializeOverviewCustomerStatus";
import { materializeOverviewCustomerTendencia } from "../../../../../src/features/overviewCustomer/sync/materializeOverviewCustomerTendencia";
import { materializeOverviewCustomerCommercialSummary } from "../../../../../src/features/overviewCustomer/sync/materializeOverviewCustomerCommercialSummary";
import type { OverviewCustomerMonthlyEvolutionSeed } from "../../../../../src/features/overviewCustomer/sync/materializeOverviewCustomerMonthlyEvolution";
import type { OverviewCustomerCommercialSummarySeed } from "../../../../../src/features/overviewCustomer/sync/materializeOverviewCustomerCommercialSummary";
import type {
  OverviewCustomerCommercialSummary,
  OverviewCustomerCommercialSummarySnapshot,
  OverviewCustomerTendenciaLabel,
  OverviewCustomerTendenciaSnapshot,
} from "../../../../../src/features/overviewCustomer/models/OverviewCustomerIdentity";

// A fully-populated commercial summary with only the two fields the status
// derivation reads (recência + ciclo) varying; the rest are irrelevant zeros.
function summaryFor(
  daysSinceLastPurchase: number | null,
  purchaseFrequencyDays: number | null,
): OverviewCustomerCommercialSummary {
  return {
    revenueSinceJan2024: 0,
    revenueLast30Days: 0,
    revenueLast12Months: 0,
    orderCountSinceJan2024: 0,
    orderCountLast12Months: 0,
    averageTicketSinceJan2024: 0,
    averageTicketLast12Months: 0,
    volumeSinceJan2024: 0,
    volumeLast30Days: 0,
    volumeLast12Months: 0,
    marginPercentWeightedByRevenue: null,
    purchaseFrequencyDays,
    daysSinceLastPurchase,
    maxInvoicedOrderMarginPercent: null,
    minInvoicedOrderMarginPercent: null,
  };
}

function snapshotFor(
  label: OverviewCustomerTendenciaLabel,
  daysSinceLastPurchase: number | null,
  purchaseFrequencyDays: number | null,
): {
  tendencia: OverviewCustomerTendenciaSnapshot;
  commercialSummary: OverviewCustomerCommercialSummarySnapshot;
} {
  return {
    tendencia: { customers: { "1": { pct: null, label, series12m: [] } } },
    commercialSummary: {
      customers: { "1": summaryFor(daysSinceLastPurchase, purchaseFrequencyDays) },
    },
  };
}

function estadoOf(
  label: OverviewCustomerTendenciaLabel,
  recencia: number | null,
  ciclo: number | null,
): string {
  const snapshot = materializeOverviewCustomerStatus(snapshotFor(label, recencia, ciclo));
  return snapshot.customers["1"].estado;
}

describe("materializeOverviewCustomerStatus", () => {
  // --- The four states (one fixture each) -----------------------------------

  it("classifies tendência >= estável and recência <= ciclo as Ativo/saudável (success)", () => {
    const snapshot = materializeOverviewCustomerStatus(snapshotFor("subindo", 5, 30));

    assert.deepStrictEqual(snapshot.customers["1"], {
      estado: "ativo",
      tone: "success",
      label: "Ativo/saudável",
    });
  });

  it("classifies estável trend with recência beyond 2x ciclo as Estável (neutral)", () => {
    const snapshot = materializeOverviewCustomerStatus(snapshotFor("estavel", 100, 30));

    assert.deepStrictEqual(snapshot.customers["1"], {
      estado: "estavel",
      tone: "neutral",
      label: "Estável",
    });
  });

  it("classifies a falling trend inside 2x ciclo as Em atenção (warning)", () => {
    const snapshot = materializeOverviewCustomerStatus(snapshotFor("caindo", 10, 30));

    assert.deepStrictEqual(snapshot.customers["1"], {
      estado: "atencao",
      tone: "warning",
      label: "Em atenção",
    });
  });

  it("classifies caindo AND recência > 2x ciclo as Em risco (danger)", () => {
    const snapshot = materializeOverviewCustomerStatus(snapshotFor("caindo", 100, 30));

    assert.deepStrictEqual(snapshot.customers["1"], {
      estado: "risco",
      tone: "danger",
      label: "Em risco",
    });
  });

  // --- Recência boundaries (relative to ciclo) ------------------------------

  it("keeps recência == ciclo on the Ativo/saudável side", () => {
    // recência == ciclo is <= ciclo -> saudável, not atenção.
    assert.strictEqual(estadoOf("subindo", 30, 30), "ativo");
    assert.strictEqual(estadoOf("estavel", 30, 30), "ativo");
  });

  it("moves to Em atenção just above 1x ciclo", () => {
    assert.strictEqual(estadoOf("subindo", 31, 30), "atencao");
    assert.strictEqual(estadoOf("estavel", 31, 30), "atencao");
  });

  it("keeps recência == 2x ciclo on the Em atenção side (not Em risco)", () => {
    // recência == 2x ciclo is <= 2x ciclo -> atenção even when caindo.
    assert.strictEqual(estadoOf("caindo", 60, 30), "atencao");
    assert.strictEqual(estadoOf("subindo", 60, 30), "atencao");
  });

  it("falls to Em risco only when caindo AND recência strictly beyond 2x ciclo", () => {
    assert.strictEqual(estadoOf("caindo", 61, 30), "risco");
    // Not falling, same recência -> remaining neutral case, never risco.
    assert.strictEqual(estadoOf("subindo", 61, 30), "estavel");
    assert.strictEqual(estadoOf("estavel", 61, 30), "estavel");
  });

  it("treats a falling trend inside 1x ciclo as Em atenção (trend alone triggers it)", () => {
    assert.strictEqual(estadoOf("caindo", 5, 30), "atencao");
  });

  // --- Missing data ---------------------------------------------------------

  it("defaults to Estável (neutral) when the customer has no purchases (recência null)", () => {
    const snapshot = materializeOverviewCustomerStatus(snapshotFor("caindo", null, 30));

    assert.deepStrictEqual(snapshot.customers["1"], {
      estado: "estavel",
      tone: "neutral",
      label: "Estável",
    });
  });

  it("defaults to Estável (neutral) when the ciclo is unknown (purchaseFrequencyDays null)", () => {
    assert.strictEqual(estadoOf("caindo", 100, null), "estavel");
  });

  it("defaults to Estável (neutral) when the ciclo is non-positive", () => {
    assert.strictEqual(estadoOf("subindo", 10, 0), "estavel");
  });

  it("defaults to Estável when a customer has tendência but no commercial summary", () => {
    const snapshot = materializeOverviewCustomerStatus({
      tendencia: { customers: { "9": { pct: 50, label: "subindo", series12m: [] } } },
      commercialSummary: { customers: {} },
    });

    assert.strictEqual(snapshot.customers["9"].estado, "estavel");
  });

  it("defaults the tendência label to estável for a customer with summary but no tendência", () => {
    const snapshot = materializeOverviewCustomerStatus({
      tendencia: { customers: {} },
      commercialSummary: { customers: { "7": summaryFor(5, 30) } },
    });

    // no tendência row -> estável label -> saudável since recência <= ciclo.
    assert.strictEqual(snapshot.customers["7"].estado, "ativo");
  });

  // --- Parity with the real materializers (no drift) ------------------------

  it("agrees with the tendência materializer at the +/-10% dead-band boundary", () => {
    // Fixed now so the 24-month window is deterministic.
    const now = new Date("2026-12-15T00:00:00.000Z");
    // +10% exactly -> estável label (dead-band inclusive); recência <= ciclo -> ativo.
    const monthlySeed: OverviewCustomerMonthlyEvolutionSeed = {
      rows: [
        { customerCode: 42, month: "2025-03", revenue: 1000, volume: 0, orderCount: 1, marginPercent: null },
        { customerCode: 42, month: "2026-03", revenue: 1100, volume: 0, orderCount: 1, marginPercent: null },
      ],
    };
    const tendencia = materializeOverviewCustomerTendencia(monthlySeed, now);
    assert.strictEqual(tendencia.customers["42"].label, "estavel");

    // Two orders 20 days apart, last one 10 days ago -> ciclo 20, recência 10.
    const summarySeed: OverviewCustomerCommercialSummarySeed = {
      lines: [
        { customerCode: 42, orderId: 1, issuedAt: "2026-11-15", productCode: "P1", quantityInvoiced: 1, quantityReturned: 0, unitPrice: 100, lineMarginPercent: null },
        { customerCode: 42, orderId: 2, issuedAt: "2026-12-05", productCode: "P1", quantityInvoiced: 1, quantityReturned: 0, unitPrice: 100, lineMarginPercent: null },
      ],
    };
    const commercialSummary = materializeOverviewCustomerCommercialSummary(summarySeed, now);
    assert.strictEqual(commercialSummary.customers["42"].purchaseFrequencyDays, 20);
    assert.strictEqual(commercialSummary.customers["42"].daysSinceLastPurchase, 10);

    const status = materializeOverviewCustomerStatus({ tendencia, commercialSummary });
    assert.strictEqual(status.customers["42"].estado, "ativo");
  });
});
