import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  materializeOverviewCustomerMixGrupos,
  type OverviewCustomerMixGruposLine,
} from "../../../../../src/features/overviewCustomer/sync/materializeOverviewCustomerMixGrupos";

function line(
  overrides: Partial<OverviewCustomerMixGruposLine> = {},
): OverviewCustomerMixGruposLine {
  return {
    customerCode: 1,
    orderId: 9001,
    issuedAt: "2024-05-01",
    productCode: "A1",
    groupCode: "G1",
    groupName: "ACIDOS",
    derivationCode: "5",
    quantityInvoiced: 1,
    quantityReturned: 0,
    unitPrice: 10,
    lineMarginPercent: null,
    ...overrides,
  };
}

describe("materializeOverviewCustomerMixGrupos", () => {
  it("aggregates several codpros into one group with weighted price and margin", () => {
    // Two codpros of G1, deliberately weighted so neither price nor margin
    // equals the naive average of the two lines.
    //  A1: net 10, preuni 10, margin 10 -> vol 10, rev 100
    //  A2: net 30, preuni 30, margin 50 -> vol 30, rev 900
    const snapshot = materializeOverviewCustomerMixGrupos({
      lines: [
        line({
          productCode: "A1",
          quantityInvoiced: 10,
          unitPrice: 10,
          lineMarginPercent: 10,
          issuedAt: "2024-03-01",
        }),
        line({
          productCode: "A2",
          quantityInvoiced: 30,
          unitPrice: 30,
          lineMarginPercent: 50,
          issuedAt: "2024-06-15",
        }),
      ],
    });

    const groups = snapshot.customers["1"];
    assert.strictEqual(groups.length, 1);
    const g1 = groups[0];
    assert.strictEqual(g1.groupCode, "G1");
    assert.strictEqual(g1.groupName, "ACIDOS");
    assert.strictEqual(g1.quantity, 40);
    assert.strictEqual(g1.volume, 40);
    assert.strictEqual(g1.revenue, 1000);
    // volume-weighted price = (10*10 + 30*30) / 40 = 1000/40 = 25 (naive avg = 20)
    assert.strictEqual(g1.averagePrice, 25);
    // revenue-weighted margin = (100*10 + 900*50) / 1000 = 46000/1000 = 46 (naive avg = 30)
    assert.strictEqual(g1.marginPercentWeightedByRevenue, 46);
    // MAX of the two purchase dates
    assert.strictEqual(g1.lastPurchaseAt, "2024-06-15");
    // single group -> 100% of the customer total
    assert.strictEqual(g1.revenueShare, 100);
    // component sums stored for later re-aggregation from derivações (WOR-104)
    assert.strictEqual(g1.weightedPriceNumerator, 1000);
    assert.strictEqual(g1.weightedMarginNumerator, 46000);
    assert.strictEqual(g1.weightedMarginDenominator, 1000);
    // both codpros share the same packaging "5" -> a single derivação that
    // carries the whole group, re-aggregated from the same component sums.
    assert.strictEqual(g1.derivacoes.length, 1);
    const d5 = g1.derivacoes[0];
    assert.strictEqual(d5.derivationCode, "5");
    assert.strictEqual(d5.quantity, 40);
    assert.strictEqual(d5.volume, 40);
    assert.strictEqual(d5.revenue, 1000);
    assert.strictEqual(d5.averagePrice, 25);
    assert.strictEqual(d5.marginPercentWeightedByRevenue, 46);
    assert.strictEqual(d5.lastPurchaseAt, "2024-06-15");
    // single derivação -> 100% within the group
    assert.strictEqual(d5.revenueShareInGroup, 100);
  });

  it("buckets codpros without a group into OUTROS and keeps it last", () => {
    // G1 rev 1000, G2 rev 130 (with the 101072 half-volume rule), G3 rev 5,
    // OUTROS rev 10. OUTROS must sit last even though its revenue beats G3.
    const snapshot = materializeOverviewCustomerMixGrupos({
      lines: [
        line({
          productCode: "A1",
          groupCode: "G1",
          groupName: "ACIDOS",
          quantityInvoiced: 10,
          unitPrice: 10,
          lineMarginPercent: 10,
          issuedAt: "2024-03-01",
        }),
        line({
          productCode: "A2",
          groupCode: "G1",
          groupName: "ACIDOS",
          quantityInvoiced: 30,
          unitPrice: 30,
          lineMarginPercent: 50,
          issuedAt: "2024-06-15",
        }),
        line({
          productCode: "101072",
          groupCode: "G2",
          groupName: "DILUIDOS",
          quantityInvoiced: 13,
          unitPrice: 10,
          lineMarginPercent: null,
          issuedAt: "2024-02-10",
        }),
        line({
          productCode: "B1",
          groupCode: "G3",
          groupName: "BASES",
          quantityInvoiced: 1,
          unitPrice: 5,
          lineMarginPercent: 0,
          issuedAt: "2024-05-05",
        }),
        line({
          productCode: "Z9",
          groupCode: null,
          groupName: null,
          quantityInvoiced: 2,
          unitPrice: 5,
          lineMarginPercent: 10,
          issuedAt: "2024-01-20",
        }),
      ],
    });

    const groups = snapshot.customers["1"];
    assert.deepStrictEqual(
      groups.map((g) => g.groupCode),
      ["G1", "G2", "G3", "OUTROS"],
    );

    const g2 = groups[1];
    assert.strictEqual(g2.groupName, "DILUIDOS");
    assert.strictEqual(g2.quantity, 13);
    // 101072 half-volume rule: net 13 -> volume 6.5
    assert.strictEqual(g2.volume, 6.5);
    assert.strictEqual(g2.revenue, 130);
    // price is volume-weighted: (10 * 6.5) / 6.5 = 10
    assert.strictEqual(g2.averagePrice, 10);
    // no line carries a margin -> null
    assert.strictEqual(g2.marginPercentWeightedByRevenue, null);

    const outros = groups[3];
    assert.strictEqual(outros.groupCode, "OUTROS");
    assert.strictEqual(outros.groupName, "OUTROS PRODUTOS");
    assert.strictEqual(outros.revenue, 10);

    // Mix% = share of the customer TOTAL revenue (1000+130+5+10 = 1145)
    assert.strictEqual(groups[0].revenueShare, 87.34);
    assert.strictEqual(groups[1].revenueShare, 11.35);
    assert.strictEqual(groups[2].revenueShare, 0.44);
    assert.strictEqual(groups[3].revenueShare, 0.87);
  });

  it("ignores lines before the commercial cutoff", () => {
    const snapshot = materializeOverviewCustomerMixGrupos({
      lines: [
        line({
          productCode: "A1",
          quantityInvoiced: 10,
          unitPrice: 10,
          issuedAt: "2024-03-01",
        }),
        line({
          productCode: "A1",
          quantityInvoiced: 999,
          unitPrice: 10,
          issuedAt: "2023-12-31",
        }),
      ],
    });

    const groups = snapshot.customers["1"];
    assert.strictEqual(groups.length, 1);
    // the 2023 line (quantity 999) is excluded -> only the 2024 line counts
    assert.strictEqual(groups[0].quantity, 10);
    assert.strictEqual(groups[0].revenue, 100);
  });

  it("omits customers with no invoiced revenue", () => {
    const snapshot = materializeOverviewCustomerMixGrupos({
      lines: [
        // customer 1: a real invoiced line
        line({ customerCode: 1, quantityInvoiced: 1, quantityReturned: 0, unitPrice: 10 }),
        // customer 2: fully returned -> net quantity 0 -> no revenue
        line({ customerCode: 2, quantityInvoiced: 5, quantityReturned: 5, unitPrice: 10 }),
      ],
    });

    assert.ok("1" in snapshot.customers);
    assert.strictEqual("2" in snapshot.customers, false);
  });

  describe("derivação level (WOR-104)", () => {
    it("sums several codpros of the group into one derivação per codder", () => {
      // Three codpros of G1, two packagings. Packaging "5" is fed by A1+A3,
      // packaging "45" by A2 alone — the derivação total must sum across codpros.
      const snapshot = materializeOverviewCustomerMixGrupos({
        lines: [
          line({ productCode: "A1", derivationCode: "5", quantityInvoiced: 10, unitPrice: 10 }),
          line({ productCode: "A2", derivationCode: "45", quantityInvoiced: 4, unitPrice: 50 }),
          line({ productCode: "A3", derivationCode: "5", quantityInvoiced: 6, unitPrice: 20 }),
        ],
      });

      const g1 = snapshot.customers["1"][0];
      // one group, two derivações
      assert.strictEqual(g1.derivacoes.length, 2);
      // ordered by revenue desc: "5" rev (100+120)=220, "45" rev 200
      assert.deepStrictEqual(
        g1.derivacoes.map((d) => d.derivationCode),
        ["5", "45"],
      );
      const d5 = g1.derivacoes[0];
      assert.strictEqual(d5.quantity, 16);
      assert.strictEqual(d5.volume, 16);
      assert.strictEqual(d5.revenue, 220);
      // volume-weighted price across A1+A3 = (10*10 + 20*6) / 16 = 220/16 = 13.75
      assert.strictEqual(d5.averagePrice, 13.75);
      // group revenue = 220 + 200 = 420; shares within the group
      assert.strictEqual(d5.revenueShareInGroup, 52.38);
      assert.strictEqual(g1.derivacoes[1].revenueShareInGroup, 47.62);
      // group totals re-aggregated from its derivações
      assert.strictEqual(g1.revenue, 420);
      assert.strictEqual(g1.quantity, 20);
    });

    it("treats 25 and 25C as distinct packagings (never merges the suffix)", () => {
      const snapshot = materializeOverviewCustomerMixGrupos({
        lines: [
          line({ productCode: "A1", derivationCode: "25", quantityInvoiced: 10, unitPrice: 30 }),
          line({ productCode: "A2", derivationCode: "25C", quantityInvoiced: 5, unitPrice: 20 }),
        ],
      });

      const g1 = snapshot.customers["1"][0];
      assert.strictEqual(g1.derivacoes.length, 2);
      // "25" rev 300 > "25C" rev 100 -> "25" first, suffix preserved verbatim
      assert.deepStrictEqual(
        g1.derivacoes.map((d) => d.derivationCode),
        ["25", "25C"],
      );
      assert.strictEqual(g1.derivacoes[0].revenue, 300);
      assert.strictEqual(g1.derivacoes[1].revenue, 100);
    });

    it("expands the OUTROS bucket into its own derivações", () => {
      const snapshot = materializeOverviewCustomerMixGrupos({
        lines: [
          line({ productCode: "A1", groupCode: "G1", groupName: "ACIDOS", derivationCode: "5" }),
          line({
            productCode: "Z9",
            groupCode: null,
            groupName: null,
            derivationCode: "45",
            quantityInvoiced: 3,
            unitPrice: 10,
          }),
          line({
            productCode: "Z8",
            groupCode: null,
            groupName: null,
            derivationCode: "5",
            quantityInvoiced: 2,
            unitPrice: 10,
          }),
        ],
      });

      const groups = snapshot.customers["1"];
      const outros = groups.find((g) => g.groupCode === "OUTROS");
      assert.ok(outros);
      // OUTROS has its own packagings "45" (rev 30) and "5" (rev 20)
      assert.deepStrictEqual(
        outros.derivacoes.map((d) => d.derivationCode),
        ["45", "5"],
      );
      assert.strictEqual(outros.derivacoes[0].revenue, 30);
      assert.strictEqual(outros.derivacoes[1].revenue, 20);
    });

    it("reports a null derivação margin when no line carries one", () => {
      const snapshot = materializeOverviewCustomerMixGrupos({
        lines: [
          line({ derivationCode: "5", lineMarginPercent: null, quantityInvoiced: 4, unitPrice: 10 }),
        ],
      });

      const g1 = snapshot.customers["1"][0];
      assert.strictEqual(g1.derivacoes[0].marginPercentWeightedByRevenue, null);
      assert.strictEqual(g1.marginPercentWeightedByRevenue, null);
    });

    it("has derivação revenue shares summing to ~100% within each group", () => {
      const snapshot = materializeOverviewCustomerMixGrupos({
        lines: [
          line({ groupCode: "G1", derivationCode: "5", quantityInvoiced: 7, unitPrice: 13 }),
          line({ groupCode: "G1", derivationCode: "45", quantityInvoiced: 3, unitPrice: 29 }),
          line({ groupCode: "G1", derivationCode: "25C", quantityInvoiced: 11, unitPrice: 3 }),
          line({ groupCode: "G2", derivationCode: "5", quantityInvoiced: 5, unitPrice: 8 }),
          line({ groupCode: "G2", derivationCode: "45", quantityInvoiced: 2, unitPrice: 40 }),
        ],
      });

      for (const group of snapshot.customers["1"]) {
        const sum = group.derivacoes.reduce((acc, d) => acc + d.revenueShareInGroup, 0);
        assert.ok(
          Math.abs(sum - 100) < 0.05,
          `derivação shares of ${group.groupCode} should sum to ~100, got ${sum}`,
        );
      }
    });
  });
});
