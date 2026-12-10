import type {
  OverviewCustomerTendencia,
  OverviewCustomerTendenciaLabel,
  OverviewCustomerTendenciaSnapshot,
} from "../models/OverviewCustomerIdentity";
import type { OverviewCustomerMonthlyEvolutionSeed } from "./materializeOverviewCustomerMonthlyEvolution";

const TREND_MONTHS = 12;
const DEAD_BAND_PERCENT = 10;

/**
 * Builds the per-customer tendência aggregate from the monthly-revenue seed
 * (the same seed the evolução-mensal step consumes). Steps are independent, so
 * this materializer owns its own derivation — it never reads another step's
 * output (see MAP RISK #2).
 *
 * The window is derived from `now`: the most recent 12 months versus the 12
 * months before them. Months with no row are summed as 0 revenue; a customer
 * with no revenue at all in the prior 12 months is labelled estável/neutral so
 * a new customer never reads as a false "subindo" (MAP RISK #1).
 */
export function materializeOverviewCustomerTendencia(
  seed: OverviewCustomerMonthlyEvolutionSeed,
  now: Date = new Date(),
): OverviewCustomerTendenciaSnapshot {
  const revenueByCustomerMonth = new Map<number, Map<string, number>>();

  for (const row of seed.rows) {
    if (!isValidRevenueRow(row)) {
      continue;
    }
    const byMonth = revenueByCustomerMonth.get(row.customerCode) ?? new Map<string, number>();
    byMonth.set(row.month, (byMonth.get(row.month) ?? 0) + row.revenue);
    revenueByCustomerMonth.set(row.customerCode, byMonth);
  }

  const recentMonths = buildMonthWindow(now, 0, TREND_MONTHS);
  const priorMonths = buildMonthWindow(now, TREND_MONTHS, TREND_MONTHS);

  const customers: Record<string, OverviewCustomerTendencia> = {};
  for (const [customerCode, byMonth] of revenueByCustomerMonth.entries()) {
    const series12m = recentMonths.map((month) => round2(byMonth.get(month) ?? 0));
    const recentTotal = round2(series12m.reduce((acc, value) => acc + value, 0));
    const priorTotal = round2(
      priorMonths.reduce((acc, month) => acc + (byMonth.get(month) ?? 0), 0),
    );

    customers[String(customerCode)] = {
      ...classifyTrend(recentTotal, priorTotal),
      series12m,
    };
  }

  return { customers };
}

function classifyTrend(
  recentTotal: number,
  priorTotal: number,
): { pct: number | null; label: OverviewCustomerTendenciaLabel } {
  if (priorTotal <= 0) {
    return { pct: null, label: "estavel" };
  }

  const pct = round2(((recentTotal - priorTotal) / priorTotal) * 100);
  if (pct > DEAD_BAND_PERCENT) {
    return { pct, label: "subindo" };
  }
  if (pct < -DEAD_BAND_PERCENT) {
    return { pct, label: "caindo" };
  }
  return { pct, label: "estavel" };
}

/**
 * Returns `count` month keys ("YYYY-MM"), oldest → newest, for the window that
 * ends `offsetBack` months before the current month.
 */
function buildMonthWindow(now: Date, offsetBack: number, count: number): string[] {
  const months: string[] = [];
  for (let index = count - 1; index >= 0; index -= 1) {
    months.push(monthKey(now, offsetBack + index));
  }
  return months;
}

function monthKey(now: Date, monthsBack: number): string {
  const absoluteMonth = now.getUTCFullYear() * 12 + now.getUTCMonth() - monthsBack;
  const year = Math.floor(absoluteMonth / 12);
  const month = absoluteMonth - year * 12; // 0-based, always 0..11
  return `${year}-${String(month + 1).padStart(2, "0")}`;
}

function isValidRevenueRow(row: OverviewCustomerMonthlyEvolutionSeed["rows"][number]): boolean {
  return (
    Number.isInteger(row.customerCode) &&
    row.customerCode > 0 &&
    /^\d{4}-\d{2}$/.test(row.month) &&
    Number.isFinite(row.revenue)
  );
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
