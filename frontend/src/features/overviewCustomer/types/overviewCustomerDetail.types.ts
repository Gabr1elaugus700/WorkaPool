import type { OverviewCustomerStoppedProduct } from "./overviewCustomerStoppedProducts.types";

export type BranchIndicator = "MGA" | "CTB" | "BOTH";

export type OverviewCustomerIdentity = {
  customerCode: number;
  tradeName: string;
  document: string;
  city: string;
  state: string;
  segment: string | null;
  registrationDate: string | null;
  primaryCodRep: number | null;
  firstInvoicedPurchaseAt: string | null;
  lastInvoicedPurchaseAt: string | null;
  lastLostOrderAt: string | null;
  lastCommercialMovementAt: string | null;
  invoicedCountLast12Months?: number;
  lostCountLast12Months?: number;
  branchIndicator: BranchIndicator;
};

export type OverviewCustomerOrderCounts = {
  invoicedSinceJan2024: number;
  lostSinceJan2024: number;
  totalSinceJan2024: number;
  invoicedLast60Days: number;
  lostLast60Days: number;
  totalLast60Days: number;
};

export type OverviewCustomerTopMixEntry = {
  productCode: string;
  productName: string;
  revenueShare: number;
};

export type OverviewCustomerTendenciaLabel = "subindo" | "estavel" | "caindo";

export type OverviewCustomerTendencia = {
  pct: number | null;
  label: OverviewCustomerTendenciaLabel;
  series12m: number[];
};

export type OverviewCustomerStoppedProductsSummary = {
  count: number;
  top3: OverviewCustomerStoppedProduct[];
};

export type OverviewCustomerRelevanciaClasse = "A" | "B" | "C";

/**
 * Relevância de carteira (ABC do cliente): classe A/B/C dentro da carteira do
 * representante responsável e o % que o cliente representa nela. `null` quando o
 * cliente não tem representante ou a carteira não tem faturamento.
 */
export type OverviewCustomerRelevancia = {
  classe: OverviewCustomerRelevanciaClasse | null;
  percentualCarteira: number | null;
};

export type OverviewCustomerStatusEstado = "ativo" | "estavel" | "atencao" | "risco";

export type OverviewCustomerStatusTone = "success" | "neutral" | "warning" | "danger";

/**
 * Status do cliente (WOR-96): veredito em 4 estados derivado no sync de
 * tendência + recência. `tone` segue a Semantic Status Rule e `label` é o texto
 * pt-BR exibido no badge. Renderizado como badge semântico — nunca um número.
 */
export type OverviewCustomerStatus = {
  estado: OverviewCustomerStatusEstado;
  tone: OverviewCustomerStatusTone;
  label: string;
};

export type OverviewCustomerDetailResponse = {
  customer: OverviewCustomerIdentity;
  commercialSummary: {
    revenueSinceJan2024: number;
    revenueLast30Days: number;
    revenueLast12Months: number;
    orderCountSinceJan2024: number;
    orderCountLast12Months: number;
    averageTicketSinceJan2024: number;
    averageTicketLast12Months: number;
    volumeSinceJan2024: number;
    volumeLast30Days: number;
    volumeLast12Months: number;
    marginPercentWeightedByRevenue: number | null;
    purchaseFrequencyDays: number | null;
    daysSinceLastPurchase: number | null;
    maxInvoicedOrderMarginPercent: number | null;
    minInvoicedOrderMarginPercent: number | null;
  };
  orderCounts?: OverviewCustomerOrderCounts;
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
