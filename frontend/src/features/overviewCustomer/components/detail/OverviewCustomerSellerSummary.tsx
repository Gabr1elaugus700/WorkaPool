import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { OverviewCustomerSectionCard } from "../OverviewCustomerSectionCard";
import { SignalGadget } from "../signals";
import type { SignalTone } from "../signals";
import type {
  OverviewCustomerTendencia,
  OverviewCustomerTendenciaLabel,
  OverviewCustomerStoppedProductsSummary,
  OverviewCustomerRelevancia,
  OverviewCustomerRelevanciaClasse,
  OverviewCustomerStatus,
  OverviewCustomerTopMixEntry,
} from "../../types/overviewCustomerDetail.types";
import { resolveOverviewCustomerRecenciaSignal } from "../../utils/overviewCustomerRecencia.utils";
import { resolveOverviewCustomerStoppedProductsSignal } from "../../utils/overviewCustomerStoppedProducts.utils";
import { OverviewCustomerTendenciaSparkline } from "./OverviewCustomerTendenciaSparkline";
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
  status: OverviewCustomerStatus;
  recencia: OverviewCustomerSellerSummaryRecencia;
  marginPercentWeightedByRevenue: number | null;
  relevancia: OverviewCustomerRelevancia;
  topMix: OverviewCustomerTopMixEntry[];
  tendencia: OverviewCustomerTendencia;
  stoppedProducts: OverviewCustomerStoppedProductsSummary;
  onViewProducts?: () => void;
  onViewStoppedProducts?: () => void;
};

const TENDENCIA_TONE: Record<OverviewCustomerTendenciaLabel, SignalTone> = {
  subindo: "success",
  caindo: "danger",
  // "estável" is the resting state — neutral, never a new hue.
  estavel: "neutral",
};

function formatTendenciaValue(tendencia: OverviewCustomerTendencia): string {
  if (tendencia.label === "estavel" || tendencia.pct == null) {
    return "Estável";
  }
  const signed = tendencia.pct > 0 ? `+${formatOverviewPercent(tendencia.pct)}` : formatOverviewPercent(tendencia.pct);
  return signed;
}

function TendenciaGadget({ tendencia }: { tendencia: OverviewCustomerTendencia }) {
  const tone = TENDENCIA_TONE[tendencia.label];

  return (
    <SignalGadget
      card
      label="Tendência 12m"
      tone={tone}
      value={formatTendenciaValue(tendencia)}
      hint="vs. 12 meses anteriores"
      footer={
        <OverviewCustomerTendenciaSparkline series={tendencia.series12m} tone={tone} />
      }
    />
  );
}

// Status verdict pill (4 states) — a soft tone-tinted chip, never a number.
const STATUS_PILL_CLASS: Record<SignalTone, string> = {
  success: "bg-primary/10 text-primary",
  warning: "bg-warning/15 text-warning",
  danger: "bg-destructive/10 text-destructive",
  neutral: "bg-muted text-muted-foreground",
};

function recenciaHint(purchaseFrequencyDays: number | null): string {
  if (purchaseFrequencyDays == null || purchaseFrequencyDays <= 0) {
    return "Ciclo não informado";
  }
  return `Ciclo de ${formatPurchaseFrequencyDays(purchaseFrequencyDays)}`;
}

// Relevância ABC tone scale (DESIGN.md Semantic Status Rule): A is the account
// worth fighting for (success), C the least relevant (danger), B the resting
// middle (neutral). A customer without a portfolio class renders neutral.
const RELEVANCIA_TONE: Record<OverviewCustomerRelevanciaClasse, SignalTone> = {
  A: "success",
  B: "neutral",
  C: "danger",
};

function relevanciaTone(classe: OverviewCustomerRelevanciaClasse | null): SignalTone {
  return classe == null ? "neutral" : RELEVANCIA_TONE[classe];
}

function relevanciaValue(relevancia: OverviewCustomerRelevancia): string {
  if (relevancia.classe == null) {
    return "Não informado";
  }
  return `Cliente ${relevancia.classe} · ${formatOverviewPercent(relevancia.percentualCarteira)}`;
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
  status,
  recencia,
  marginPercentWeightedByRevenue,
  relevancia,
  topMix,
  tendencia,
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
      {/* Status do cliente (veredito 4 estados) — pill semântico no topo, nunca um número. */}
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <span
          className={cn(
            "inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-[15px] font-bold",
            STATUS_PILL_CLASS[status.tone],
          )}
        >
          <span className="h-2.5 w-2.5 rounded-full bg-current" aria-hidden="true" />
          {status.label}
        </span>
        <span className="text-xs text-muted-foreground">
          Definido por tendência + recência — sem nota numérica.
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <SignalGadget
          card
          label="Recência"
          tone={recenciaSignal.tone}
          value={formatDaysSinceLastPurchase(recencia.daysSinceLastPurchase)}
          hint={recenciaHint(recencia.purchaseFrequencyDays)}
        />
        <TendenciaGadget tendencia={tendencia} />
        <SignalGadget
          card
          label="Produtos parados"
          tone={stoppedSignal.tone}
          value={`${formatOverviewNumber(stoppedProducts.count)} parados`}
          hint="SKUs parados além do próprio ciclo"
        />
        <SignalGadget
          card
          label="Relevância na carteira"
          tone={relevanciaTone(relevancia.classe)}
          value={relevanciaValue(relevancia)}
          hint="Posição na carteira do representante"
        />
        <SignalGadget
          card
          label="Margem ponderada"
          value={formatOverviewPercent(marginPercentWeightedByRevenue)}
          hint="Ponderada pelo faturamento"
        />
      </div>
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <TopMixList topMix={topMix} onViewProducts={onViewProducts} />
        <StoppedProductsTeaser
          stoppedProducts={stoppedProducts}
          onViewStoppedProducts={onViewStoppedProducts}
        />
      </div>
    </OverviewCustomerSectionCard>
  );
}
