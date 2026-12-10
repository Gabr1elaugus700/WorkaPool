import type {
  OverviewCustomerRelevancia,
  OverviewCustomerRelevanciaClasse,
  OverviewCustomerRelevanciaSnapshot,
} from "../models/OverviewCustomerIdentity";

/**
 * One customer's contribution to its rep's portfolio, already aggregated by the
 * Senior query: the customer, the rep responsible for it (`primaryCodRep`) and
 * its invoiced revenue over the last 12 months.
 */
export type OverviewCustomerRelevanciaSeedRow = {
  customerCode: number;
  primaryCodRep: number | null;
  revenue12m: number;
};

export type OverviewCustomerRelevanciaSeed = {
  customers: OverviewCustomerRelevanciaSeedRow[];
};

// Pareto band boundaries over cumulative portfolio revenue share.
const CLASS_A_MAX_SHARE = 0.8;
const CLASS_B_MAX_SHARE = 0.95;
// Shares are rounded to this many places before the band comparison so that
// floating-point dust never flips a customer across a boundary.
const SHARE_COMPARISON_PRECISION = 1e6;

/**
 * Relevância de carteira — the first CROSS-customer aggregate in the Overview
 * sync. It buckets every customer by its `primaryCodRep`, ranks each rep's
 * portfolio by 12m revenue, and assigns a Pareto ABC class plus the customer's
 * share of that rep's portfolio. The result is keyed by `customerCode` so the
 * read path is O(1).
 *
 * Pareto rule (exact): within a rep's portfolio, customers are ranked by
 * `revenue12m` descending, ties broken by `customerCode` ascending (stable and
 * independent of seed order). A customer is classified by the cumulative
 * revenue share of the customers ranked strictly ABOVE it (its predecessors):
 *   - predecessors' share  < 80%        -> A
 *   - predecessors' share in [80%, 95%) -> B
 *   - predecessors' share  >= 95%        -> C
 * Classifying on the predecessors' share (rather than the share including the
 * customer itself) is what keeps the boundary-crossing customer in the
 * lower-severity (better) band it is leaving: the top — or sole — customer of a
 * portfolio always has predecessors' share 0% and is therefore A at 100%, and a
 * single customer that alone exceeds 80% is still A.
 *
 * Degrades to a null relevância (`{ classe: null, percentualCarteira: null }`)
 * for customers without a `primaryCodRep` and for every customer of a rep whose
 * whole portfolio has zero (or negative) revenue — there is no Pareto basis to
 * rank in either case.
 */
export function materializeOverviewCustomerRelevancia(
  seed: OverviewCustomerRelevanciaSeed,
): OverviewCustomerRelevanciaSnapshot {
  const customers: Record<string, OverviewCustomerRelevancia> = {};
  const portfolios = new Map<number, OverviewCustomerRelevanciaSeedRow[]>();

  for (const row of seed.customers) {
    if (row.primaryCodRep == null) {
      customers[String(row.customerCode)] = nullRelevancia();
      continue;
    }
    const portfolio = portfolios.get(row.primaryCodRep);
    if (portfolio) {
      portfolio.push(row);
    } else {
      portfolios.set(row.primaryCodRep, [row]);
    }
  }

  for (const portfolio of portfolios.values()) {
    const portfolioTotal = portfolio.reduce(
      (sum, row) => sum + Math.max(row.revenue12m, 0),
      0,
    );

    if (portfolioTotal <= 0) {
      for (const row of portfolio) {
        customers[String(row.customerCode)] = nullRelevancia();
      }
      continue;
    }

    const ranked = [...portfolio].sort((a, b) => {
      if (b.revenue12m !== a.revenue12m) {
        return b.revenue12m - a.revenue12m;
      }
      return a.customerCode - b.customerCode;
    });

    let predecessorRevenue = 0;
    for (const row of ranked) {
      const predecessorShare = predecessorRevenue / portfolioTotal;
      customers[String(row.customerCode)] = {
        classe: classify(predecessorShare),
        percentualCarteira: round2((row.revenue12m / portfolioTotal) * 100),
      };
      predecessorRevenue += Math.max(row.revenue12m, 0);
    }
  }

  return { customers };
}

function classify(predecessorShare: number): OverviewCustomerRelevanciaClasse {
  const share =
    Math.round(predecessorShare * SHARE_COMPARISON_PRECISION) /
    SHARE_COMPARISON_PRECISION;
  if (share < CLASS_A_MAX_SHARE) {
    return "A";
  }
  if (share < CLASS_B_MAX_SHARE) {
    return "B";
  }
  return "C";
}

function nullRelevancia(): OverviewCustomerRelevancia {
  return { classe: null, percentualCarteira: null };
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
