import type { SignalTone } from "../components/signals/signalTone";

export type OverviewCustomerRecenciaSignal = {
  tone: SignalTone;
};

/**
 * Recência vs. ciclo: days since last purchase measured against the
 * customer's own purchase frequency (ciclo).
 *
 * - <= 1x ciclo  -> success (buying on cadence)
 * - 1x..2x ciclo -> warning (slipping)
 * - > 2x ciclo   -> danger (silent)
 * - unknown gap or ciclo -> neutral (cannot judge)
 */
export function resolveOverviewCustomerRecenciaSignal(
  daysSinceLastPurchase: number | null,
  purchaseFrequencyDays: number | null,
): OverviewCustomerRecenciaSignal {
  if (
    daysSinceLastPurchase == null ||
    purchaseFrequencyDays == null ||
    purchaseFrequencyDays <= 0
  ) {
    return { tone: "neutral" };
  }

  if (daysSinceLastPurchase <= purchaseFrequencyDays) {
    return { tone: "success" };
  }

  if (daysSinceLastPurchase <= purchaseFrequencyDays * 2) {
    return { tone: "warning" };
  }

  return { tone: "danger" };
}
