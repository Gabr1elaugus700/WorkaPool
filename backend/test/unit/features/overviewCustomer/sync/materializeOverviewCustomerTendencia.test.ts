import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { materializeOverviewCustomerTendencia } from "../../../../../src/features/overviewCustomer/sync/materializeOverviewCustomerTendencia";
import type { OverviewCustomerMonthlyEvolutionSeed } from "../../../../../src/features/overviewCustomer/sync/materializeOverviewCustomerMonthlyEvolution";

// Fixed "now" so the 24-month window is deterministic:
//   recent 12m  = 2026-01 .. 2026-12
//   prior 12m   = 2025-01 .. 2025-12
const NOW = new Date("2026-12-15T00:00:00.000Z");

function revenueRow(
  customerCode: number,
  month: string,
  revenue: number,
): OverviewCustomerMonthlyEvolutionSeed["rows"][number] {
  return { customerCode, month, revenue, volume: 0, orderCount: 1, marginPercent: null };
}

describe("materializeOverviewCustomerTendencia", () => {
  it("labels a customer whose last 12m beat the prior 12m by >10% as subindo", () => {
    const seed: OverviewCustomerMonthlyEvolutionSeed = {
      rows: [revenueRow(123, "2025-06", 1000), revenueRow(123, "2026-06", 1200)],
    };

    const snapshot = materializeOverviewCustomerTendencia(seed, NOW);

    const tendencia = snapshot.customers["123"];
    assert.strictEqual(tendencia.label, "subindo");
    assert.strictEqual(tendencia.pct, 20);
    assert.strictEqual(tendencia.series12m.length, 12);
    // series is oldest -> newest across the recent window; 2026-06 is index 5.
    assert.strictEqual(tendencia.series12m[5], 1200);
    assert.strictEqual(tendencia.series12m[0], 0);
  });

  it("labels a customer within the +/-10% dead-band as estavel", () => {
    const seed: OverviewCustomerMonthlyEvolutionSeed = {
      rows: [revenueRow(55, "2025-03", 1000), revenueRow(55, "2026-03", 1050)],
    };

    const snapshot = materializeOverviewCustomerTendencia(seed, NOW);

    const tendencia = snapshot.customers["55"];
    assert.strictEqual(tendencia.label, "estavel");
    assert.strictEqual(tendencia.pct, 5);
  });

  it("treats exactly +10% as inside the dead-band (estavel, not subindo)", () => {
    const seed: OverviewCustomerMonthlyEvolutionSeed = {
      rows: [revenueRow(77, "2025-03", 1000), revenueRow(77, "2026-03", 1100)],
    };

    const snapshot = materializeOverviewCustomerTendencia(seed, NOW);

    assert.strictEqual(snapshot.customers["77"].label, "estavel");
    assert.strictEqual(snapshot.customers["77"].pct, 10);
  });

  it("labels a customer whose last 12m dropped more than 10% as caindo", () => {
    const seed: OverviewCustomerMonthlyEvolutionSeed = {
      rows: [revenueRow(9, "2025-09", 1000), revenueRow(9, "2026-09", 800)],
    };

    const snapshot = materializeOverviewCustomerTendencia(seed, NOW);

    const tendencia = snapshot.customers["9"];
    assert.strictEqual(tendencia.label, "caindo");
    assert.strictEqual(tendencia.pct, -20);
  });

  it("degrades to estavel/neutral (pct null) when there is no prior-12m revenue", () => {
    // Only recent-window revenue, nothing in the prior 12 months -> a false
    // "subindo" would be misleading, so the aggregate stays neutral.
    const seed: OverviewCustomerMonthlyEvolutionSeed = {
      rows: [revenueRow(1, "2026-03", 500), revenueRow(1, "2026-11", 700)],
    };

    const snapshot = materializeOverviewCustomerTendencia(seed, NOW);

    const tendencia = snapshot.customers["1"];
    assert.strictEqual(tendencia.label, "estavel");
    assert.strictEqual(tendencia.pct, null);
    assert.strictEqual(tendencia.series12m.length, 12);
    assert.strictEqual(tendencia.series12m[2], 500);
    assert.strictEqual(tendencia.series12m[10], 700);
  });

  it("sums missing prior months as zero revenue (incomplete prior window)", () => {
    // Prior window has a single month of data; the other 11 are treated as 0.
    const seed: OverviewCustomerMonthlyEvolutionSeed = {
      rows: [revenueRow(2, "2025-12", 100), revenueRow(2, "2026-01", 500)],
    };

    const snapshot = materializeOverviewCustomerTendencia(seed, NOW);

    const tendencia = snapshot.customers["2"];
    // recent total 500 vs prior total 100 -> +400%
    assert.strictEqual(tendencia.label, "subindo");
    assert.strictEqual(tendencia.pct, 400);
  });
});
