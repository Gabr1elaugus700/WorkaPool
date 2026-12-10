import type { OverviewCustomerStoppedProductsSnapshot } from "../models/OverviewCustomerIdentity";
import {
  materializeOverviewCustomerPurchasedProducts,
  type OverviewCustomerPurchasedProductsSeed,
} from "./materializeOverviewCustomerPurchasedProducts";

const DAY_MS = 24 * 60 * 60 * 1000;
const TWELVE_MONTHS_IN_DAYS = 365;

export type OverviewCustomerStoppedProductsSeed = OverviewCustomerPurchasedProductsSeed;

/**
 * "Deixou de comprar" (produtos parados): per-customer SKUs bought within the
 * last 12 months but silent for longer than that SKU's own average ciclo
 * (per-SKU frequencyDays). Reuses the purchased-products materializer so the
 * revenue (faturamento histórico), ciclo-por-SKU and última compra definitions
 * stay in lockstep with the Produtos & Mix aggregate.
 */
export function materializeOverviewCustomerStoppedProducts(
  seed: OverviewCustomerStoppedProductsSeed,
  now: Date = new Date(),
): OverviewCustomerStoppedProductsSnapshot {
  const purchased = materializeOverviewCustomerPurchasedProducts(seed);

  const customers: OverviewCustomerStoppedProductsSnapshot["customers"] = {};
  for (const [customerCode, products] of Object.entries(purchased.customers)) {
    const stopped = products
      .filter((product) => product.frequencyDays !== null)
      .map((product) => ({
        productCode: product.productCode,
        productName: product.productName,
        faturamentoHistorico: product.revenue,
        cicloSku: product.frequencyDays as number,
        diasParado: diffDays(toUtcDate(product.lastPurchaseAt), now),
        ultimaCompra: product.lastPurchaseAt,
      }))
      .filter(
        (entry) =>
          entry.diasParado <= TWELVE_MONTHS_IN_DAYS &&
          entry.diasParado > entry.cicloSku,
      );

    stopped.sort((a, b) => {
      if (b.faturamentoHistorico !== a.faturamentoHistorico) {
        return b.faturamentoHistorico - a.faturamentoHistorico;
      }
      return a.productCode.localeCompare(b.productCode);
    });

    if (stopped.length > 0) {
      customers[customerCode] = stopped;
    }
  }

  return { customers };
}

function diffDays(from: Date, to: Date): number {
  return Math.floor((to.getTime() - from.getTime()) / DAY_MS);
}

function toUtcDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}
