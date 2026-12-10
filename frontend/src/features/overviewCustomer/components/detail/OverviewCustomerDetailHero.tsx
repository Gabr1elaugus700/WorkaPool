import { Badge } from "@/components/ui/badge";
import { MapPin, MessageSquare } from "lucide-react";
import React from "react";
import { cn } from "@/lib/utils";
import type { OverviewCustomerIdentity } from "../../types/overviewCustomerDetail.types";
import {
  deriveOverviewCustomerInitials,
  formatOverviewBranchIndicator,
} from "../../utils/overviewCustomerIdentity.utils";
import {
  estimateNextPurchaseDate,
  formatEstimatedDaysUntilNextPurchase,
  formatIsoDateLabel,
} from "@/utils/formatDate";
import {
  formatOverviewCurrency,
  formatOverviewNumber,
} from "../../utils/overviewCustomerFormatters";

export type OverviewCustomerDetailHeroCommercialSignals = {
  purchaseFrequencyDays: number | null;
  daysSinceLastPurchase: number | null;
};

export type OverviewCustomerDetailHeroBilling = {
  revenueLast30Days: number;
  volumeLast30Days: number;
  revenueLast12Months: number;
  volumeLast12Months: number;
};

type OverviewCustomerDetailHeroProps = {
  customer: OverviewCustomerIdentity;
  commercialSignals: OverviewCustomerDetailHeroCommercialSignals;
  billing: OverviewCustomerDetailHeroBilling;
  onOpenObservations?: () => void;
};

type FooterItemProps = {
  label: string;
  value: React.ReactNode;
  valueClassName?: string;
};

function BillingBlock({
  label,
  revenue,
  volume,
  emphasis = false,
}: {
  label: string;
  revenue: number;
  volume: number;
  emphasis?: boolean;
}) {
  return (
    <div className="space-y-0.5">
      <p className="text-xs font-medium uppercase tracking-wide text-primary-foreground/75">
        {label}
      </p>
      <p
        className={cn(
          "font-semibold tabular-nums tracking-tight text-primary-foreground",
          emphasis ? "text-3xl" : "text-base",
        )}
      >
        {formatOverviewCurrency(revenue)}
      </p>
      <p className="text-sm text-primary-foreground/75">
        Volume{" "}
        <span className="font-semibold tabular-nums text-primary-foreground">
          {formatOverviewNumber(volume)}
        </span>
      </p>
    </div>
  );
}

function FooterItem({ label, value, valueClassName }: FooterItemProps) {
  return (
    <div className="space-y-1 px-3 py-2">
      <p className="text-[0.65rem] uppercase tracking-wide text-primary-foreground/70">
        {label}
      </p>
      <p
        className={cn(
          "text-sm font-semibold tabular-nums text-primary-foreground",
          valueClassName,
        )}
      >
        {value}
      </p>
    </div>
  );
}

export function OverviewCustomerDetailHero({
  customer,
  commercialSignals,
  billing,
  onOpenObservations,
}: OverviewCustomerDetailHeroProps) {
  const initials = deriveOverviewCustomerInitials(customer.tradeName);
  const estimatedNextPurchase = estimateNextPurchaseDate(
    customer.lastInvoicedPurchaseAt,
    commercialSignals.purchaseFrequencyDays,
  );
  const estimatedDaysLabel = formatEstimatedDaysUntilNextPurchase(
    customer.lastInvoicedPurchaseAt,
    commercialSignals.purchaseFrequencyDays,
  );
  const lastPurchaseIsToday = commercialSignals.daysSinceLastPurchase === 0;
  const lastPurchaseLabel = customer.lastInvoicedPurchaseAt
    ? `${formatIsoDateLabel(customer.lastInvoicedPurchaseAt)}${
        lastPurchaseIsToday ? " (Hoje)" : ""
      }`
    : "Não informado";

  const badgeClass =
    "border-primary-foreground/25 bg-primary-foreground/10 text-primary-foreground hover:bg-primary-foreground/10";

  return (
    <section className="overflow-hidden rounded-lg border border-primary/60 bg-primary text-primary-foreground shadow-sm">
      <div className="flex flex-col gap-5 p-5 md:flex-row md:items-start md:justify-between md:gap-8 md:p-6">
        <div className="flex min-w-0 flex-1 items-start gap-4">
          <div
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-primary-foreground/15 text-lg font-bold text-primary-foreground"
            aria-hidden="true"
          >
            {initials}
          </div>
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-semibold tracking-tight md:text-2xl">
                {customer.tradeName}
              </h2>
              {onOpenObservations ? (
                <button
                  type="button"
                  onClick={onOpenObservations}
                  aria-label="Histórico de observações"
                  title="Histórico de observações"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md text-primary-foreground/80 transition-colors hover:bg-primary-foreground/10 hover:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-foreground/60"
                >
                  <MessageSquare className="h-5 w-5" aria-hidden="true" />
                </button>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline" className={badgeClass}>
                Cód #{customer.customerCode}
              </Badge>
              {customer.segment ? (
                <Badge variant="outline" className={badgeClass}>
                  {customer.segment}
                </Badge>
              ) : null}
              <Badge variant="outline" className={badgeClass}>
                Filial {formatOverviewBranchIndicator(customer.branchIndicator)}
              </Badge>
              <Badge variant="outline" className={badgeClass}>
                CNPJ {customer.document}
              </Badge>
              <Badge variant="outline" className={badgeClass}>
                <MapPin className="mr-1 h-3 w-3" aria-hidden="true" />
                {customer.city}/{customer.state}
              </Badge>
            </div>
          </div>
        </div>
        <div className="flex shrink-0 gap-8 md:justify-end md:text-right">
          <BillingBlock
            label="Faturamento · 30 dias"
            revenue={billing.revenueLast30Days}
            volume={billing.volumeLast30Days}
            emphasis
          />
          <BillingBlock
            label="Faturamento · 12 meses"
            revenue={billing.revenueLast12Months}
            volume={billing.volumeLast12Months}
          />
        </div>
      </div>
      <div className="mx-5 mb-5 grid grid-cols-2 gap-x-2 gap-y-1 rounded-lg bg-primary-foreground/10 p-1 sm:grid-cols-3 lg:grid-cols-5 md:mx-6 md:mb-6">
        <FooterItem
          label="Vendedor responsável"
          value={
            customer.primaryCodRep != null
              ? `Rep. #${customer.primaryCodRep}`
              : "Não informado"
          }
        />
        <FooterItem
          label="Data de cadastro"
          value={formatIsoDateLabel(customer.registrationDate)}
        />
        <FooterItem
          label="Primeira compra"
          value={formatIsoDateLabel(customer.firstInvoicedPurchaseAt)}
        />
        <FooterItem label="Última compra realizada" value={lastPurchaseLabel} />
        <FooterItem
          label="Próx. compra estimada"
          value={
            estimatedNextPurchase
              ? `${formatIsoDateLabel(estimatedNextPurchase)}${
                  estimatedDaysLabel ? ` (${estimatedDaysLabel})` : ""
                }`
              : "Não informado"
          }
        />
      </div>
    </section>
  );
}
