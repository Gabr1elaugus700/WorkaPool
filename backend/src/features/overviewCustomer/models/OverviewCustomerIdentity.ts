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
  lastLostOrderAt?: string | null;
  lastCommercialMovementAt?: string | null;
  invoicedCountLast12Months?: number;
  lostCountLast12Months?: number;
  invoicedCountSinceJan2024?: number;
  lostCountSinceJan2024?: number;
  invoicedCountLast60Days?: number;
  lostCountLast60Days?: number;
  branchIndicator: BranchIndicator;
  orderCountLast12Months?: number;
  revenueLast12Months?: number;
  daysSinceLastPurchase?: number | null;
};

export type OverviewCustomerCommercialSummary = {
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

export type OverviewCustomerIdentitySnapshot = {
  customers: Record<string, OverviewCustomerIdentity>;
};

export type OverviewCustomerCommercialSummarySnapshot = {
  customers: Record<string, OverviewCustomerCommercialSummary>;
};

export type OverviewCustomerMonthlyEvolutionRow = {
  month: string;
  revenue: number;
  volume: number;
  orderCount: number;
  marginPercent: number | null;
};

export type OverviewCustomerMonthlyEvolutionSnapshot = {
  customers: Record<string, OverviewCustomerMonthlyEvolutionRow[]>;
};

export type OverviewCustomerPurchasedProduct = {
  productCode: string;
  productName: string;
  quantity: number;
  volume: number;
  revenue: number;
  averagePrice: number;
  marginPercentWeightedByRevenue: number | null;
  firstPurchaseAt: string;
  lastPurchaseAt: string;
  frequencyDays: number | null;
  revenueShare: number;
};

export type OverviewCustomerPurchasedProductsSnapshot = {
  customers: Record<string, OverviewCustomerPurchasedProduct[]>;
};

export type OverviewCustomerStoppedProduct = {
  productCode: string;
  productName: string;
  faturamentoHistorico: number;
  cicloSku: number;
  diasParado: number;
  ultimaCompra: string;
};

export type OverviewCustomerStoppedProductsSnapshot = {
  customers: Record<string, OverviewCustomerStoppedProduct[]>;
};

export type OverviewCustomerRecentInvoicedOrderItem = {
  productCode: string;
  productName: string;
  quantity: number;
  volume: number;
  revenue: number;
  unitPrice: number;
  marginPercent: number | null;
};

export type OverviewCustomerRecentInvoicedOrder = {
  orderNumber: number;
  occurredAt: string;
  codRep: number | null;
  branchCode: number | null;
  revenue: number;
  volume: number;
  marginPercent: number | null;
  items: OverviewCustomerRecentInvoicedOrderItem[];
};

export type OverviewCustomerRecentLostOrder = {
  orderNumber: number;
  occurredAt: string;
  codRep: number | null;
  sitped: number;
};

export type OverviewCustomerRecentCommercialMotion = {
  lastInvoicedPurchaseAt: string | null;
  lastLostOrderAt: string | null;
  lastCommercialMovementAt: string | null;
  invoicedCountSinceJan2024: number;
  lostCountSinceJan2024: number;
  invoicedCountLast60Days: number;
  lostCountLast60Days: number;
  invoicedCountLast12Months: number;
  lostCountLast12Months: number;
  recentInvoicedOrders: OverviewCustomerRecentInvoicedOrder[];
  recentLostOrders: OverviewCustomerRecentLostOrder[];
};

export type OverviewCustomerRecentCommercialMotionSnapshot = {
  customers: Record<string, OverviewCustomerRecentCommercialMotion>;
};

/**
 * Tendência 12m (WOR-93): faturamento dos últimos 12 meses vs. os 12 meses
 * anteriores, classificado por banda morta de ±10%.
 *   subindo  → +Δ acima de +10%   (tone success)
 *   estavel  → dentro de ±10% OU sem base comparável nos 12m anteriores
 *   caindo   → −Δ abaixo de −10%   (tone danger)
 * `pct` é o %Δ (null quando não há faturamento nos 12m anteriores).
 * `series12m` é o faturamento mensal da janela recente (antigo → recente),
 * usado para o sparkline.
 */
export type OverviewCustomerTendenciaLabel = "subindo" | "estavel" | "caindo";

export type OverviewCustomerTendencia = {
  pct: number | null;
  label: OverviewCustomerTendenciaLabel;
  series12m: number[];
};

export type OverviewCustomerTendenciaSnapshot = {
  customers: Record<string, OverviewCustomerTendencia>;
};

export type OverviewCustomerRelevanciaClasse = "A" | "B" | "C";

/**
 * Relevância de carteira (ABC do cliente): a classe A/B/C do cliente dentro da
 * carteira do seu `primaryCodRep` por Pareto sobre faturamento 12m, e o
 * `percentualCarteira` (0–100) que ele representa nessa carteira. `null` quando
 * o cliente não tem `primaryCodRep` ou a carteira não tem faturamento.
 */
export type OverviewCustomerRelevancia = {
  classe: OverviewCustomerRelevanciaClasse | null;
  percentualCarteira: number | null;
};

export type OverviewCustomerRelevanciaSnapshot = {
  customers: Record<string, OverviewCustomerRelevancia>;
};

/**
 * Status do cliente (WOR-96): veredito em 4 estados derivado de tendência +
 * recência no sync, renderizado como badge semântico — nunca um número.
 *   ativo   → Ativo/saudável (tone success)
 *   estavel → Estável        (tone neutral — estado de repouso, sem cor nova)
 *   atencao → Em atenção     (tone warning)
 *   risco   → Em risco       (tone danger — pior estado, não cliente perdido)
 * `tone` acompanha o `estado` (escala Semantic Status Rule do DESIGN.md) e
 * `label` é o texto pt-BR exibido no badge.
 */
export type OverviewCustomerStatusEstado = "ativo" | "estavel" | "atencao" | "risco";

export type OverviewCustomerStatusTone = "success" | "neutral" | "warning" | "danger";

export type OverviewCustomerStatus = {
  estado: OverviewCustomerStatusEstado;
  tone: OverviewCustomerStatusTone;
  label: string;
};

export type OverviewCustomerStatusSnapshot = {
  customers: Record<string, OverviewCustomerStatus>;
};
