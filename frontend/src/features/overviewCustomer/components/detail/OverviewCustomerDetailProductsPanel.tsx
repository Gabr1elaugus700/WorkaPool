import { useState } from "react";
import type { OverviewCustomerPurchasedProduct } from "../../types/overviewCustomerPurchasedProducts.types";
import type { OverviewCustomerStoppedProduct } from "../../types/overviewCustomerStoppedProducts.types";
import { OverviewCustomerSectionCard } from "../OverviewCustomerSectionCard";
import { OverviewCustomerStateMessage } from "../OverviewCustomerStateMessage";
import { OverviewCustomerProductsToolbar } from "./OverviewCustomerProductsToolbar";
import { OverviewCustomerPurchasedProductsTable } from "./OverviewCustomerPurchasedProductsTable";
import { OverviewCustomerStoppedProductsTable } from "./OverviewCustomerStoppedProductsTable";
import { OverviewCustomerSectionCardSkeleton } from "./OverviewCustomerSectionCardSkeleton";

type OverviewCustomerDetailProductsPanelProps = {
  rows: OverviewCustomerPurchasedProduct[];
  isLoading: boolean;
  isError: boolean;
  stoppedRows?: OverviewCustomerStoppedProduct[];
  isStoppedLoading?: boolean;
  isStoppedError?: boolean;
};

function PurchasedSection({
  rows,
  isLoading,
  isError,
}: {
  rows: OverviewCustomerPurchasedProduct[];
  isLoading: boolean;
  isError: boolean;
}) {
  const [searchTerm, setSearchTerm] = useState("");
  const title = isLoading || isError || rows.length === 0
    ? "Produtos comprados"
    : `Produtos comprados (${rows.length})`;

  if (isLoading) {
    return (
      <OverviewCustomerSectionCardSkeleton
        title={title}
        description="Produtos com maior impacto no faturamento e na recorrência de compra."
        skeletonClassName="h-48"
        loadingLabel="Carregando produtos comprados deste cliente."
      />
    );
  }

  if (isError) {
    return (
      <OverviewCustomerSectionCard title={title} className="border-muted" contentClassName="py-1">
        <OverviewCustomerStateMessage
          message="Não foi possível carregar os produtos comprados deste cliente."
          tone="destructive"
        />
      </OverviewCustomerSectionCard>
    );
  }

  if (rows.length === 0) {
    return (
      <OverviewCustomerSectionCard title={title} className="border-muted" contentClassName="py-1">
        <OverviewCustomerStateMessage message="Nenhum produto comprado disponível para este cliente." />
      </OverviewCustomerSectionCard>
    );
  }

  return (
    <OverviewCustomerSectionCard
      title={title}
      description="Produtos com maior impacto no faturamento e na recorrência de compra."
      className="border-muted"
      contentClassName="space-y-4"
    >
      <OverviewCustomerProductsToolbar
        searchTerm={searchTerm}
        onSearchTermChange={setSearchTerm}
        productCount={rows.length}
      />
      <OverviewCustomerPurchasedProductsTable rows={rows} searchTerm={searchTerm} />
    </OverviewCustomerSectionCard>
  );
}

function StoppedSection({
  rows,
  isLoading,
  isError,
}: {
  rows: OverviewCustomerStoppedProduct[];
  isLoading: boolean;
  isError: boolean;
}) {
  const title = isLoading || isError || rows.length === 0
    ? "Deixou de comprar"
    : `Deixou de comprar (${rows.length})`;
  const description =
    "SKUs comprados nos últimos 12 meses porém parados por mais que o próprio ciclo, ordenados por faturamento histórico.";

  if (isLoading) {
    return (
      <OverviewCustomerSectionCardSkeleton
        title={title}
        description={description}
        skeletonClassName="h-40"
        loadingLabel="Carregando produtos parados deste cliente."
      />
    );
  }

  if (isError) {
    return (
      <OverviewCustomerSectionCard title={title} className="border-muted" contentClassName="py-1">
        <OverviewCustomerStateMessage
          message="Não foi possível carregar os produtos parados deste cliente."
          tone="destructive"
        />
      </OverviewCustomerSectionCard>
    );
  }

  return (
    <OverviewCustomerSectionCard
      title={title}
      description={description}
      className="border-muted"
      contentClassName="space-y-4"
    >
      <OverviewCustomerStoppedProductsTable rows={rows} />
    </OverviewCustomerSectionCard>
  );
}

export function OverviewCustomerDetailProductsPanel({
  rows,
  isLoading,
  isError,
  stoppedRows = [],
  isStoppedLoading = false,
  isStoppedError = false,
}: OverviewCustomerDetailProductsPanelProps) {
  return (
    <div className="space-y-4">
      <PurchasedSection rows={rows} isLoading={isLoading} isError={isError} />
      <StoppedSection
        rows={stoppedRows}
        isLoading={isStoppedLoading}
        isError={isStoppedError}
      />
    </div>
  );
}
