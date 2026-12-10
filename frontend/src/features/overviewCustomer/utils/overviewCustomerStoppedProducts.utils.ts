import type { SignalTone } from "../components/signals/signalTone";

export type OverviewCustomerStoppedProductsSignal = {
  tone: SignalTone;
};

/**
 * "Deixou de comprar" severity by stopped-SKU count (DESIGN.md Semantic
 * Status Rule):
 *
 * - 0      -> success (nothing silent)
 * - 1..3   -> warning (a few SKUs slipping)
 * - >= 4   -> danger (broad churn)
 */
export function resolveOverviewCustomerStoppedProductsSignal(
  count: number,
): OverviewCustomerStoppedProductsSignal {
  if (count <= 0) {
    return { tone: "success" };
  }
  if (count <= 3) {
    return { tone: "warning" };
  }
  return { tone: "danger" };
}
