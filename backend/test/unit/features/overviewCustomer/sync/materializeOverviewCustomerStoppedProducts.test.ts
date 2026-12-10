import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  materializeOverviewCustomerStoppedProducts,
  type OverviewCustomerStoppedProductsSeed,
} from "../../../../../src/features/overviewCustomer/sync/materializeOverviewCustomerStoppedProducts";

const NOW = new Date("2026-12-09T00:00:00.000Z");

describe("materializeOverviewCustomerStoppedProducts", () => {
  it("flags SKUs silent beyond their own ciclo, excludes those within ciclo, and orders by faturamento histórico", () => {
    const seed: OverviewCustomerStoppedProductsSeed = {
      lines: [
        // SKU A — two orders, ciclo 31d, last 2026-11-01 -> 38 dias parado (> ciclo): PARADO, highest revenue
        line(123, 7001, "2026-10-01", "A", "Produto A", 10, 20),
        line(123, 7002, "2026-11-01", "A", "Produto A", 5, 20),
        // SKU B — two orders, ciclo 15d, last 2026-12-05 -> 4 dias parado (<= ciclo): WITHIN ciclo, excluded
        line(123, 7003, "2026-11-20", "B", "Produto B", 3, 50),
        line(123, 7004, "2026-12-05", "B", "Produto B", 3, 50),
        // SKU C — single order -> ciclo null (cannot assess), excluded
        line(123, 7005, "2026-11-15", "C", "Produto C", 8, 10),
        // SKU D — two orders, ciclo 39d, last 2026-10-10 -> 60 dias parado (> ciclo): PARADO, lower revenue
        line(123, 7006, "2026-09-01", "D", "Produto D", 4, 10),
        line(123, 7007, "2026-10-10", "D", "Produto D", 2, 10),
      ],
    };

    const snapshot = materializeOverviewCustomerStoppedProducts(seed, NOW);
    const rows = snapshot.customers["123"];

    assert.deepStrictEqual(rows, [
      {
        productCode: "A",
        productName: "Produto A",
        faturamentoHistorico: 300,
        cicloSku: 31,
        diasParado: 38,
        ultimaCompra: "2026-11-01",
      },
      {
        productCode: "D",
        productName: "Produto D",
        faturamentoHistorico: 60,
        cicloSku: 39,
        diasParado: 60,
        ultimaCompra: "2026-10-10",
      },
    ]);
  });

  it("excludes SKUs whose last purchase is older than 12 months, dropping customers with no stopped SKUs", () => {
    const seed: OverviewCustomerStoppedProductsSeed = {
      lines: [
        // ciclo computable but last purchase > 12 months before NOW -> not "bought in the last 12 months"
        line(456, 8001, "2024-01-10", "E", "Produto E", 5, 10),
        line(456, 8002, "2024-03-10", "E", "Produto E", 5, 10),
      ],
    };

    const snapshot = materializeOverviewCustomerStoppedProducts(seed, NOW);

    assert.deepStrictEqual(snapshot.customers, {});
  });

  it("returns an empty snapshot for a customer with no purchases", () => {
    const snapshot = materializeOverviewCustomerStoppedProducts({ lines: [] }, NOW);
    assert.deepStrictEqual(snapshot.customers, {});
  });
});

function line(
  customerCode: number,
  orderId: number,
  issuedAt: string,
  productCode: string,
  productName: string,
  quantityInvoiced: number,
  unitPrice: number,
) {
  return {
    customerCode,
    orderId,
    issuedAt,
    productCode,
    productName,
    quantityInvoiced,
    quantityReturned: 0,
    unitPrice,
    lineMarginPercent: null,
  };
}
