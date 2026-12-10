import type { OverviewCustomerSyncStore } from "../sync/ports";
import { extractOverviewCustomerCommercialSummarySnapshot } from "../sync/extractOverviewCustomerCommercialSummarySnapshot";
import { extractOverviewCustomerPurchasedProductsSnapshot } from "../sync/extractOverviewCustomerPurchasedProductsSnapshot";
import { extractOverviewCustomerTendenciaSnapshot } from "../sync/extractOverviewCustomerTendenciaSnapshot";
import { extractOverviewCustomerStoppedProductsSnapshot } from "../sync/extractOverviewCustomerStoppedProductsSnapshot";
import { extractOverviewCustomerRelevanciaSnapshot } from "../sync/extractOverviewCustomerRelevanciaSnapshot";
import { extractOverviewCustomerStatusSnapshot } from "../sync/extractOverviewCustomerStatusSnapshot";
import type {
  OverviewCustomerCommercialSummary,
  OverviewCustomerIdentity,
  OverviewCustomerPurchasedProduct,
  OverviewCustomerTendencia,
  OverviewCustomerStoppedProduct,
  OverviewCustomerRelevancia,
  OverviewCustomerStatus,
} from "../models/OverviewCustomerIdentity";
import {
  buildOverviewCustomerOrderCounts,
  type OverviewCustomerOrderCounts,
} from "../utils/buildOverviewCustomerOrderCounts";
import {
  assertOverviewCustomerAccess,
  type AssertOverviewCustomerAccessInput,
} from "../utils/assertOverviewCustomerAccess";

export type { OverviewCustomerOrderCounts };

export type GetOverviewCustomerDetailInput = AssertOverviewCustomerAccessInput;

const TOP_MIX_LIMIT = 3;
const STOPPED_PRODUCTS_TEASER_LIMIT = 3;

export type OverviewCustomerTopMixEntry = {
  productCode: string;
  productName: string;
  revenueShare: number;
};

export type OverviewCustomerStoppedProductsSummary = {
  count: number;
  top3: OverviewCustomerStoppedProduct[];
};

export type OverviewCustomerDetailResult = {
  customer: OverviewCustomerIdentity;
  commercialSummary: OverviewCustomerCommercialSummary;
  orderCounts: OverviewCustomerOrderCounts;
  topMix: OverviewCustomerTopMixEntry[];
  tendencia: OverviewCustomerTendencia;
  stoppedProductsSummary: OverviewCustomerStoppedProductsSummary;
  relevancia: OverviewCustomerRelevancia;
  status: OverviewCustomerStatus;
  sync: {
    lastSuccessfulSyncAt: string | null;
    servedSnapshotId: string;
  };
};

export class GetOverviewCustomerDetailUseCase {
  constructor(private readonly store: OverviewCustomerSyncStore) {}

  async execute(input: GetOverviewCustomerDetailInput): Promise<OverviewCustomerDetailResult> {
    const [access, lastSuccessfulSyncAt] = await Promise.all([
      assertOverviewCustomerAccess(this.store, input),
      this.store.getLastSuccessfulSyncAt(),
    ]);

    const { customer, snapshot } = access;

    const commercialSummarySnapshot = extractOverviewCustomerCommercialSummarySnapshot(
      snapshot.payload,
    );
    const commercialSummary =
      commercialSummarySnapshot?.customers[String(input.customerCode)] ??
      emptyCommercialSummary();

    const purchasedProductsSnapshot = extractOverviewCustomerPurchasedProductsSnapshot(
      snapshot.payload,
    );
    const purchasedProducts =
      purchasedProductsSnapshot?.customers[String(input.customerCode)] ?? [];
    const topMix = buildTopMix(purchasedProducts);

    const tendenciaSnapshot = extractOverviewCustomerTendenciaSnapshot(snapshot.payload);
    const tendencia =
      tendenciaSnapshot?.customers[String(input.customerCode)] ?? neutralTendencia();

    const stoppedProductsSnapshot = extractOverviewCustomerStoppedProductsSnapshot(
      snapshot.payload,
    );
    const stoppedProducts =
      stoppedProductsSnapshot?.customers[String(input.customerCode)] ?? [];
    const stoppedProductsSummary: OverviewCustomerStoppedProductsSummary = {
      count: stoppedProducts.length,
      top3: stoppedProducts.slice(0, STOPPED_PRODUCTS_TEASER_LIMIT),
    };

    const relevanciaSnapshot = extractOverviewCustomerRelevanciaSnapshot(snapshot.payload);
    const relevancia =
      relevanciaSnapshot?.customers[String(input.customerCode)] ?? emptyRelevancia();

    const statusSnapshot = extractOverviewCustomerStatusSnapshot(snapshot.payload);
    const status =
      statusSnapshot?.customers[String(input.customerCode)] ?? neutralStatus();

    return {
      customer: {
        ...customer,
        lastLostOrderAt: customer.lastLostOrderAt ?? null,
        lastCommercialMovementAt:
          customer.lastCommercialMovementAt ?? customer.lastInvoicedPurchaseAt ?? null,
        invoicedCountLast12Months: customer.invoicedCountLast12Months,
        lostCountLast12Months: customer.lostCountLast12Months,
      },
      commercialSummary,
      orderCounts: buildOverviewCustomerOrderCounts(customer),
      topMix,
      tendencia,
      stoppedProductsSummary,
      relevancia,
      status,
      sync: {
        lastSuccessfulSyncAt: lastSuccessfulSyncAt
          ? lastSuccessfulSyncAt.toISOString()
          : null,
        servedSnapshotId: snapshot.id,
      },
    };
  }
}

function buildTopMix(
  products: OverviewCustomerPurchasedProduct[],
): OverviewCustomerTopMixEntry[] {
  return [...products]
    .sort((a, b) => b.revenueShare - a.revenueShare)
    .slice(0, TOP_MIX_LIMIT)
    .map((product) => ({
      productCode: product.productCode,
      productName: product.productName,
      revenueShare: product.revenueShare,
    }));
}

function neutralTendencia(): OverviewCustomerTendencia {
  return { pct: null, label: "estavel", series12m: [] };
}

function emptyRelevancia(): OverviewCustomerRelevancia {
  return { classe: null, percentualCarteira: null };
}

// Neutral default verdict when the status slice is absent from the snapshot —
// matches the derivation's own missing-data default (Estável/neutral).
function neutralStatus(): OverviewCustomerStatus {
  return { estado: "estavel", tone: "neutral", label: "Estável" };
}

function emptyCommercialSummary(): OverviewCustomerCommercialSummary {
  return {
    revenueSinceJan2024: 0,
    revenueLast30Days: 0,
    revenueLast12Months: 0,
    orderCountSinceJan2024: 0,
    orderCountLast12Months: 0,
    averageTicketSinceJan2024: 0,
    averageTicketLast12Months: 0,
    volumeSinceJan2024: 0,
    volumeLast30Days: 0,
    volumeLast12Months: 0,
    marginPercentWeightedByRevenue: null,
    purchaseFrequencyDays: null,
    daysSinceLastPurchase: null,
    maxInvoicedOrderMarginPercent: null,
    minInvoicedOrderMarginPercent: null,
  };
}
