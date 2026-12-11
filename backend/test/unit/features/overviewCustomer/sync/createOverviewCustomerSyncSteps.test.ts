import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createOverviewCustomerSyncSteps } from "../../../../../src/features/overviewCustomer/sync/createOverviewCustomerSyncSteps";
import type { OverviewCustomerIdentitySeed } from "../../../../../src/features/overviewCustomer/sync/materializeOverviewCustomerIdentity";
import type { OverviewCustomerCommercialSummarySeed } from "../../../../../src/features/overviewCustomer/sync/materializeOverviewCustomerCommercialSummary";
import type { OverviewCustomerMonthlyEvolutionSeed } from "../../../../../src/features/overviewCustomer/sync/materializeOverviewCustomerMonthlyEvolution";
import type { OverviewCustomerPurchasedProductsSeed } from "../../../../../src/features/overviewCustomer/sync/materializeOverviewCustomerPurchasedProducts";
import type { OverviewCustomerRecentCommercialMotionSeed } from "../../../../../src/features/overviewCustomer/sync/materializeOverviewCustomerRecentCommercialMotion";
import type { OverviewCustomerWinsByGroupSeed } from "../../../../../src/features/overviewCustomer/sync/materializeOverviewCustomerWinsByGroup";
import type { OverviewCustomerMixGruposSeed } from "../../../../../src/features/overviewCustomer/sync/materializeOverviewCustomerMixGrupos";

describe("createOverviewCustomerSyncSteps", () => {
  it("builds identity, summary and recent motion snapshots", async () => {
    const seed: OverviewCustomerIdentitySeed = {
      customers: [
        {
          customerCode: 123,
          tradeName: "Cliente A",
          document: "00.000.000/0001-00",
          city: "Maringa",
          state: "PR",
          segment: "Construcao",
          registrationDate: "2024-01-15",
        },
      ],
      sales: [
        {
          customerCode: 123,
          codRep: 10,
          invoiceDate: "2026-08-01",
          branchCode: 1,
          isInvoiced: true,
        },
      ],
    };
    const summarySeed: OverviewCustomerCommercialSummarySeed = {
      lines: [
        {
          customerCode: 123,
          orderId: 9001,
          issuedAt: "2026-08-01",
          productCode: "101072",
          quantityInvoiced: 4,
          quantityReturned: 0,
          unitPrice: 20,
          lineMarginPercent: 30,
        },
      ],
    };
    const purchasedSeed: OverviewCustomerPurchasedProductsSeed = {
      lines: [
        {
          customerCode: 123,
          orderId: 9001,
          issuedAt: "2026-08-01",
          productCode: "101072",
          productName: "Produto A",
          quantityInvoiced: 4,
          quantityReturned: 0,
          unitPrice: 20,
          lineMarginPercent: 30,
        },
      ],
    };
    const winsSeed: Pick<OverviewCustomerWinsByGroupSeed, "lines"> = {
      lines: [
        {
          customerCode: 123,
          orderId: 9001,
          invoiceNumber: 555,
          issuedAt: "2026-08-01",
          productCode: "101072",
          quantityInvoiced: 4,
          quantityReturned: 0,
          unitPrice: 20,
          lineMarginPercent: 30,
        },
      ],
    };
    const mixGruposSeed: Pick<OverviewCustomerMixGruposSeed, "lines"> = {
      lines: [
        {
          customerCode: 123,
          orderId: 9001,
          issuedAt: "2026-08-01",
          productCode: "101072",
          groupCode: "G01",
          groupName: "TUBOS",
          derivationCode: "5",
          quantityInvoiced: 4,
          quantityReturned: 0,
          unitPrice: 20,
          lineMarginPercent: 30,
        },
      ],
    };
    const recentMotionSeed: OverviewCustomerRecentCommercialMotionSeed = {
      invoicedLines: [
        {
          customerCode: 123,
          orderNumber: 9001,
          invoiceDate: "2026-08-01",
          codRep: 10,
          branchCode: 1,
          productCode: "P1",
          productName: "Produto 1",
          quantityInvoiced: 2,
          quantityReturned: 0,
          unitPrice: 50,
          lineMarginPercent: 15,
        },
      ],
      lostOrders: [
        {
          customerCode: 123,
          orderNumber: 9002,
          issueDate: "2026-08-03",
          sitped: 5,
          codRep: 10,
        },
      ],
    };

    const steps = createOverviewCustomerSyncSteps(
      {
        fetchSeed: async () => seed,
      },
      {
        fetchSeed: async () => summarySeed,
      },
      {
        fetchSeed: async () => ({ rows: [] }),
      },
      {
        fetchSeed: async () => purchasedSeed,
      },
      {
        fetchSeed: async () => recentMotionSeed,
      },
      {
        fetchSeed: async () => winsSeed,
      },
      {
        fetchAll: async () => [
          {
            produtoCodigo: "101072",
            grupoCodigo: "G01",
            grupoDescricao: "TUBOS",
          },
        ],
      },
      {
        fetchSeed: async () => ({
          rows: [
            {
              customerCode: 123,
              month: "2026-08",
              revenue: 1000,
              volume: 10,
              orderCount: 2,
              marginPercent: 15,
            },
          ],
        }),
      },
      {
        fetchSeed: async () => purchasedSeed,
      },
      {
        fetchSeed: async () => ({
          customers: [{ customerCode: 123, primaryCodRep: 10, revenue12m: 1000 }],
        }),
      },
      {
        fetchSeed: async () => ({
          rows: [
            {
              customerCode: 123,
              month: "2026-08",
              revenue: 1000,
              volume: 10,
              orderCount: 2,
              marginPercent: 15,
            },
          ],
        }),
      },
      {
        fetchSeed: async () => summarySeed,
      },
      {
        fetchSeed: async () => mixGruposSeed,
      },
    );

    assert.strictEqual(steps.length, 11);
    assert.strictEqual(steps[0].name, "dados-gerais-cliente");
    assert.strictEqual(steps[1].name, "resumo-comercial");
    assert.strictEqual(steps[4].name, "ganhos-por-grupo");
    assert.strictEqual(steps[5].name, "ultimo-pedido-cliente");
    assert.strictEqual(steps[6].name, "tendencia-12m");
    assert.strictEqual(steps[7].name, "produtos-parados");
    assert.strictEqual(steps[8].name, "relevancia-carteira");
    assert.strictEqual(steps[9].name, "status-cliente");
    assert.strictEqual(steps[10].name, "mix-grupos");

    const firstResult = await steps[0].execute();
    assert.ok(typeof firstResult === "object" && firstResult !== null);
    const firstRecord = firstResult as {
      customers: Record<string, { customerCode: number; primaryCodRep: number | null }>;
      metadata: { customerCount: number };
    };
    assert.strictEqual(firstRecord.metadata.customerCount, 1);
    assert.strictEqual(firstRecord.customers["123"].customerCode, 123);
    assert.strictEqual(firstRecord.customers["123"].primaryCodRep, 10);

    const secondResult = await steps[1].execute();
    assert.ok(typeof secondResult === "object" && secondResult !== null);
    const secondRecord = secondResult as {
      customers: Record<string, { orderCountLast12Months: number }>;
      metadata: { customerCount: number };
    };
    assert.strictEqual(secondRecord.metadata.customerCount, 1);
    assert.strictEqual(secondRecord.customers["123"].orderCountLast12Months, 1);

    const monthlyResult = await steps[2].execute();
    assert.ok(typeof monthlyResult === "object" && monthlyResult !== null);
    const monthlyRecord = monthlyResult as { customers: Record<string, unknown> };
    assert.deepStrictEqual(monthlyRecord.customers, {});

    const purchasedProductsResult = await steps[3].execute();
    assert.ok(typeof purchasedProductsResult === "object" && purchasedProductsResult !== null);
    const purchasedProductsRecord = purchasedProductsResult as {
      customers: Record<string, Array<{ productCode: string }>>;
      metadata: { customerCount: number };
    };
    assert.strictEqual(purchasedProductsRecord.metadata.customerCount, 1);
    assert.strictEqual(
      purchasedProductsRecord.customers["123"][0].productCode,
      "101072",
    );

    const winsByGroupResult = await steps[4].execute();
    assert.ok(typeof winsByGroupResult === "object" && winsByGroupResult !== null);
    const winsByGroupRecord = winsByGroupResult as {
      customers: Record<string, Array<{ numped: number; numnfv: number; grupoCodigo: string }>>;
      metadata: { customerCount: number };
    };
    assert.strictEqual(winsByGroupRecord.metadata.customerCount, 1);
    assert.strictEqual(winsByGroupRecord.customers["123"][0].numped, 9001);
    assert.strictEqual(winsByGroupRecord.customers["123"][0].numnfv, 555);
    assert.strictEqual(winsByGroupRecord.customers["123"][0].grupoCodigo, "G01");

    const recentMotionResult = await steps[5].execute();
    assert.ok(typeof recentMotionResult === "object" && recentMotionResult !== null);
    const recentMotionRecord = recentMotionResult as {
      customers: Record<
        string,
        {
          lastCommercialMovementAt: string | null;
          recentLostOrders: Array<{ orderNumber: number }>;
        }
      >;
      metadata: { customerCount: number };
    };
    assert.strictEqual(recentMotionRecord.metadata.customerCount, 1);
    assert.strictEqual(
      recentMotionRecord.customers["123"].lastCommercialMovementAt,
      "2026-08-03",
    );
    assert.deepStrictEqual(
      recentMotionRecord.customers["123"].recentLostOrders.map((row) => row.orderNumber),
      [9002],
    );

    const tendenciaResult = await steps[6].execute();
    assert.ok(typeof tendenciaResult === "object" && tendenciaResult !== null);
    const tendenciaRecord = tendenciaResult as {
      customers: Record<string, { label: string; pct: number | null; series12m: number[] }>;
      metadata: { customerCount: number };
    };
    assert.strictEqual(tendenciaRecord.metadata.customerCount, 1);
    assert.strictEqual(tendenciaRecord.customers["123"].label, "estavel");
    assert.strictEqual(tendenciaRecord.customers["123"].series12m.length, 12);

    const stoppedProductsResult = await steps[7].execute();
    assert.ok(typeof stoppedProductsResult === "object" && stoppedProductsResult !== null);
    const stoppedProductsRecord = stoppedProductsResult as {
      customers: Record<string, unknown>;
      metadata: { customerCount: number };
    };
    // Single order for the SKU -> no computable ciclo -> no stopped products.
    assert.strictEqual(stoppedProductsRecord.metadata.customerCount, 0);
    assert.deepStrictEqual(stoppedProductsRecord.customers, {});

    const relevanciaResult = await steps[8].execute();
    assert.ok(typeof relevanciaResult === "object" && relevanciaResult !== null);
    const relevanciaRecord = relevanciaResult as {
      customers: Record<string, { classe: string | null; percentualCarteira: number | null }>;
      metadata: { customerCount: number };
    };
    assert.strictEqual(relevanciaRecord.metadata.customerCount, 1);
    assert.deepStrictEqual(relevanciaRecord.customers["123"], {
      classe: "A",
      percentualCarteira: 100,
    });

    const statusResult = await steps[9].execute();
    assert.ok(typeof statusResult === "object" && statusResult !== null);
    const statusRecord = statusResult as {
      customers: Record<string, { estado: string; tone: string; label: string }>;
      metadata: { customerCount: number };
    };
    assert.strictEqual(statusRecord.metadata.customerCount, 1);
    // Single month of revenue (no prior window) -> estável trend; single order
    // -> no computable ciclo -> neutral default "Estável".
    assert.deepStrictEqual(statusRecord.customers["123"], {
      estado: "estavel",
      tone: "neutral",
      label: "Estável",
    });

    const mixGruposResult = await steps[10].execute();
    assert.ok(typeof mixGruposResult === "object" && mixGruposResult !== null);
    const mixGruposRecord = mixGruposResult as {
      customers: Record<
        string,
        Array<{
          groupCode: string;
          groupName: string;
          derivacoes: Array<{ derivationCode: string; revenueShareInGroup: number }>;
        }>
      >;
      metadata: { customerCount: number };
    };
    assert.strictEqual(mixGruposRecord.metadata.customerCount, 1);
    const mixGroup = mixGruposRecord.customers["123"][0];
    assert.strictEqual(mixGroup.groupCode, "G01");
    assert.strictEqual(mixGroup.groupName, "TUBOS");
    // WOR-104: the step now publishes the group's packagings (codder).
    assert.strictEqual(mixGroup.derivacoes.length, 1);
    assert.strictEqual(mixGroup.derivacoes[0].derivationCode, "5");
    assert.strictEqual(mixGroup.derivacoes[0].revenueShareInGroup, 100);
  });

  it("wires monthly evolution sync step with customer snapshot output", async () => {
    const identitySeed: OverviewCustomerIdentitySeed = {
      customers: [],
      sales: [],
    };
    const summarySeed: OverviewCustomerCommercialSummarySeed = { lines: [] };
    const monthlySeed: OverviewCustomerMonthlyEvolutionSeed = {
      rows: [
        {
          customerCode: 123,
          month: "2024-01",
          revenue: 500,
          volume: 20,
          orderCount: 3,
          marginPercent: 15,
        },
      ],
    };

    const steps = createOverviewCustomerSyncSteps(
      { fetchSeed: async () => identitySeed },
      { fetchSeed: async () => summarySeed },
      { fetchSeed: async () => monthlySeed },
      { fetchSeed: async () => ({ lines: [] }) },
      { fetchSeed: async () => ({ invoicedLines: [], lostOrders: [] }) },
      { fetchSeed: async () => ({ lines: [] }) },
      { fetchAll: async () => [] },
      { fetchSeed: async () => ({ rows: [] }) },
      { fetchSeed: async () => ({ lines: [] }) },
      { fetchSeed: async () => ({ customers: [] }) },
      { fetchSeed: async () => ({ rows: [] }) },
      { fetchSeed: async () => ({ lines: [] }) },
      { fetchSeed: async () => ({ lines: [] }) },
    );

    const monthlyResult = await steps[2].execute();
    assert.ok(typeof monthlyResult === "object" && monthlyResult !== null);
    const monthlyRecord = monthlyResult as {
      customers: Record<string, Array<{ month: string }>>;
      metadata: { customerCount: number };
    };
    assert.strictEqual(monthlyRecord.metadata.customerCount, 1);
    assert.deepStrictEqual(monthlyRecord.customers["123"], [
      {
        month: "2024-01",
        revenue: 500,
        volume: 20,
        orderCount: 3,
        marginPercent: 15,
      },
    ]);
  });
});
