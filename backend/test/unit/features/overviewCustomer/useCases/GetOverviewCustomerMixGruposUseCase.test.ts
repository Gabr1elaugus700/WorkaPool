import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Role } from "@prisma/client";
import { AppError } from "../../../../../src/utils/AppError";
import { GetOverviewCustomerMixGruposUseCase } from "../../../../../src/features/overviewCustomer/useCases/GetOverviewCustomerMixGruposUseCase";
import { InMemoryOverviewCustomerSyncStore } from "../../../../helpers/InMemoryOverviewCustomerSyncStore";

function identityCustomer(primaryCodRep = 10) {
  return {
    customerCode: 123,
    tradeName: "Cliente A",
    document: "00.000.000/0001-00",
    city: "Maringa",
    state: "PR",
    segment: "Construcao",
    registrationDate: "2024-01-15",
    primaryCodRep,
    firstInvoicedPurchaseAt: "2024-02-01",
    lastInvoicedPurchaseAt: "2026-08-01",
    lastLostOrderAt: "2026-08-05",
    lastCommercialMovementAt: "2026-08-05",
    branchIndicator: "MGA" as const,
  };
}

function mixGrupoRow() {
  return {
    groupCode: "G01",
    groupName: "ACIDOS",
    quantity: 40,
    volume: 40,
    revenue: 1000,
    averagePrice: 25,
    marginPercentWeightedByRevenue: 46,
    lastPurchaseAt: "2024-06-15",
    revenueShare: 100,
    // component sums are internal snapshot state and must NOT leak into the DTO
    weightedPriceNumerator: 1000,
    weightedMarginNumerator: 46000,
    weightedMarginDenominator: 1000,
    derivacoes: [],
  };
}

function seedStore(primaryCodRep = 10) {
  const store = new InMemoryOverviewCustomerSyncStore();
  store.seedSuccessfulSnapshot(
    {
      id: "snap-mix-1",
      publishedAt: new Date("2026-01-10T00:00:00.000Z"),
      payload: {
        "dados-gerais-cliente": {
          customers: { "123": identityCustomer(primaryCodRep) },
        },
        "mix-grupos": {
          customers: { "123": [mixGrupoRow()] },
        },
      },
    },
    new Date("2026-01-10T00:00:00.000Z"),
  );
  return store;
}

describe("GetOverviewCustomerMixGruposUseCase", () => {
  it("returns the group tree DTO for ADMIN without leaking component sums", async () => {
    const useCase = new GetOverviewCustomerMixGruposUseCase(seedStore());

    const result = await useCase.execute({ customerCode: 123, role: Role.ADMIN });

    assert.strictEqual(result.customerCode, 123);
    assert.deepStrictEqual(result.groups, [
      {
        groupCode: "G01",
        groupName: "ACIDOS",
        quantity: 40,
        volume: 40,
        revenue: 1000,
        averagePrice: 25,
        marginPercentWeightedByRevenue: 46,
        lastPurchaseAt: "2024-06-15",
        revenueShare: 100,
        derivacoes: [],
      },
    ]);
  });

  it("allows GERENTE_DPTO for any customer", async () => {
    const useCase = new GetOverviewCustomerMixGruposUseCase(seedStore());

    const result = await useCase.execute({ customerCode: 123, role: Role.GERENTE_DPTO });

    assert.strictEqual(result.groups.length, 1);
  });

  it("allows VENDAS only inside their portfolio", async () => {
    const useCase = new GetOverviewCustomerMixGruposUseCase(seedStore(10));

    const result = await useCase.execute({
      customerCode: 123,
      role: Role.VENDAS,
      codRep: 10,
    });

    assert.strictEqual(result.groups.length, 1);
  });

  it("rejects VENDAS outside their portfolio with 403", async () => {
    const useCase = new GetOverviewCustomerMixGruposUseCase(seedStore(10));

    await assert.rejects(
      () => useCase.execute({ customerCode: 123, role: Role.VENDAS, codRep: 20 }),
      (error: unknown) => {
        assert.ok(error instanceof AppError);
        assert.strictEqual(error.statusCode, 403);
        assert.strictEqual(error.code, "OVERVIEW_CUSTOMER_FORBIDDEN");
        return true;
      },
    );
  });

  it("returns empty groups when the customer exists but the mix-grupos slice is missing", async () => {
    const store = new InMemoryOverviewCustomerSyncStore();
    store.seedSuccessfulSnapshot(
      {
        id: "snap-mix-empty",
        publishedAt: new Date("2026-01-10T00:00:00.000Z"),
        payload: {
          "dados-gerais-cliente": {
            customers: { "123": identityCustomer(10) },
          },
          "mix-grupos": { customers: {} },
        },
      },
      new Date("2026-01-10T00:00:00.000Z"),
    );
    const useCase = new GetOverviewCustomerMixGruposUseCase(store);

    const result = await useCase.execute({ customerCode: 123, role: Role.ADMIN });

    assert.deepStrictEqual(result, { customerCode: 123, groups: [] });
  });

  it("404s a customer that is absent from the Overview snapshot", async () => {
    const store = new InMemoryOverviewCustomerSyncStore();
    store.seedSuccessfulSnapshot(
      {
        id: "snap-mix-unknown",
        publishedAt: new Date("2026-01-10T00:00:00.000Z"),
        payload: {
          "dados-gerais-cliente": { customers: {} },
          "mix-grupos": { customers: {} },
        },
      },
      new Date("2026-01-10T00:00:00.000Z"),
    );
    const useCase = new GetOverviewCustomerMixGruposUseCase(store);

    await assert.rejects(
      () => useCase.execute({ customerCode: 123, role: Role.ADMIN }),
      (error: unknown) => {
        assert.ok(error instanceof AppError);
        assert.strictEqual(error.statusCode, 404);
        assert.strictEqual(error.code, "OVERVIEW_CUSTOMER_NOT_FOUND");
        return true;
      },
    );
  });
});
