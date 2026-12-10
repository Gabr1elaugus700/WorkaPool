import { ArrowRight } from "lucide-react";
import { OverviewCustomerSectionCard } from "../OverviewCustomerSectionCard";
import { SignalGadget } from "../signals";
import type {
  OverviewCustomerStoppedProductsSummary,
  OverviewCustomerTopMixEntry,
} from "../../types/overviewCustomerDetail.types";
import { resolveOverviewCustomerRecenciaSignal } from "../../utils/overviewCustomerRecencia.utils";
import { resolveOverviewCustomerStoppedProductsSignal } from "../../utils/overviewCustomerStoppedProducts.utils";
import {
  formatDaysSinceLastPurchase,
  formatPurchaseFrequencyDays,
} from "@/utils/formatDate";
import {
  formatOverviewDecimal,
  formatOverviewNumber,
  formatOverviewPercent,
} from "../../utils/overviewCustomerFormatters";

export type OverviewCustomerSellerSummaryRecencia = {
  daysSinceLastPurchase: number | null;
  purchaseFrequencyDays: number | null;
};

export type OverviewCustomerSellerSummaryProps = {
  recencia: OverviewCustomerSellerSummaryRecencia;
  marginPercentWeightedByRevenue: number | null;
  topMix: OverviewCustomerTopMixEntry[];
  stoppedProducts: OverviewCustomerStoppedProductsSummary;
  onViewProducts?: () => void;
  onViewStoppedProducts?: () => void;
};

function recenciaHint(purchaseFrequencyDays: number | null): string {
  if (purchaseFrequencyDays == null || purchaseFrequencyDays <= 0) {
    return "Ciclo não informado";
  }
  return `Ciclo de ${formatPurchaseFrequencyDays(purchaseFrequencyDays)}`;
}

function TopMixList({
  topMix,
  onViewProducts,
}: {
  topMix: OverviewCustomerTopMixEntry[];
  onViewProducts?: () => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Top do que ele compra
        </p>
        {onViewProducts ? (
          <button
            type="button"
            onClick={onViewProducts}
            className="inline-flex items-center gap-1 text-xs font-medium text-primary transition-colors hover:text-primary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            Produtos &amp; Mix
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>
      {topMix.length > 0 ? (
        <ol className="space-y-1.5">
          {topMix.map((product) => (
            <li
              key={product.productCode}
              className="flex items-baseline justify-between gap-3 text-sm"
            >
              <span className="min-w-0 truncate font-medium text-foreground">
                {product.productName}
              </span>
              <span className="shrink-0 tabular-nums text-muted-foreground">
                {formatOverviewDecimal(product.revenueShare)}%
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-muted-foreground">Sem compras registradas</p>
      )}
    </div>
  );
}

function StoppedProductsTeaser({
  stoppedProducts,
  onViewStoppedProducts,
}: {
  stoppedProducts: OverviewCustomerStoppedProductsSummary;
  onViewStoppedProducts?: () => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          O que ele parou de comprar
        </p>
        {onViewStoppedProducts ? (
          <button
            type="button"
            onClick={onViewStoppedProducts}
            className="inline-flex items-center gap-1 text-xs font-medium text-primary transition-colors hover:text-primary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            Produtos &amp; Mix
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>
      {stoppedProducts.top3.length > 0 ? (
        <ol className="space-y-1.5">
          {stoppedProducts.top3.map((product) => (
            <li
              key={product.productCode}
              className="flex items-baseline justify-between gap-3 text-sm"
            >
              <span className="min-w-0 truncate font-medium text-foreground">
                {product.productName}
              </span>
              <span className="shrink-0 tabular-nums text-muted-foreground">
                {formatOverviewNumber(product.diasParado)} dias
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-muted-foreground">Nenhum produto parado</p>
      )}
    </div>
  );
}

/**
 * "Resumo pro vendedor" — the first-fold seller report block below the hero.
 * Renders only from the detail payload (first paint, no lazy fetches).
 */
export function OverviewCustomerSellerSummary({
  recencia,
  marginPercentWeightedByRevenue,
  topMix,
  stoppedProducts,
  onViewProducts,
  onViewStoppedProducts,
}: OverviewCustomerSellerSummaryProps) {
  const recenciaSignal = resolveOverviewCustomerRecenciaSignal(
    recencia.daysSinceLastPurchase,
    recencia.purchaseFrequencyDays,
  );
  const stoppedSignal = resolveOverviewCustomerStoppedProductsSignal(
    stoppedProducts.count,
  );

  return (
    <OverviewCustomerSectionCard
      title="Resumo pro vendedor"
      description="posição da última sincronização"
    >
      {/* Status do cliente (veredito 4 estados): slot renderizado por WOR-96 via <StatusBadge>. */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <SignalGadget
          label="Recência"
          tone={recenciaSignal.tone}
          value={formatDaysSinceLastPurchase(recencia.daysSinceLastPurchase)}
          hint={recenciaHint(recencia.purchaseFrequencyDays)}
        />
        <SignalGadget
          label="Margem ponderada"
          value={formatOverviewPercent(marginPercentWeightedByRevenue)}
        />
        <SignalGadget
          label="Deixou de comprar"
          tone={stoppedSignal.tone}
          value={`${formatOverviewNumber(stoppedProducts.count)} parados`}
          hint="SKUs parados além do próprio ciclo"
        />
        <TopMixList topMix={topMix} onViewProducts={onViewProducts} />
        <StoppedProductsTeaser
          stoppedProducts={stoppedProducts}
          onViewStoppedProducts={onViewStoppedProducts}
        />
      </div>
    </OverviewCustomerSectionCard>
  );
}
