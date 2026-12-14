import { useState } from "react";
import { Input } from "@/components/ui/input";
import type { OverviewCustomerMixGrupo } from "../../types/overviewCustomerMixGrupos.types";
import type { OverviewCustomerStoppedProduct } from "../../types/overviewCustomerStoppedProducts.types";
import { OverviewCustomerSectionCard } from "../OverviewCustomerSectionCard";
import { OverviewCustomerStateMessage } from "../OverviewCustomerStateMessage";
import { OverviewCustomerMixGruposTable } from "./OverviewCustomerMixGruposTable";
import { OverviewCustomerStoppedProductsTable } from "./OverviewCustomerStoppedProductsTable";
import { OverviewCustomerSectionCardSkeleton } from "./OverviewCustomerSectionCardSkeleton";

type OverviewCustomerDetailProductsPanelProps = {
  groups: OverviewCustomerMixGrupo[];
  isLoading: boolean;
  isError: boolean;
  stoppedRows?: OverviewCustomerStoppedProduct[];
  isStoppedLoading?: boolean;
  isStoppedError?: boolean;
};

const MIX_GRUPOS_DESCRIPTION =
  "Mix por grupo de produto, somando todos os itens de cada grupo. Valores na posição da última sincronização.";

function MixGruposSection({
  rows,
  isLoading,
  isError,
}: {
  rows: OverviewCustomerMixGrupo[];
  isLoading: boolean;
  isError: boolean;
}) {
  const [searchTerm, setSearchTerm] = useState("");
  const title =
    isLoading || isError || rows.length === 0
      ? "Produtos & Mix por grupo"
      : `Produtos & Mix por grupo (${rows.length})`;

  if (isLoading) {
    return (
      <OverviewCustomerSectionCardSkeleton
        title={title}
        description={MIX_GRUPOS_DESCRIPTION}
        skeletonClassName="h-48"
        loadingLabel="Carregando mix por grupo deste cliente."
      />
    );
  }

  if (isError) {
    return (
      <OverviewCustomerSectionCard title={title} className="border-muted" contentClassName="py-1">
        <OverviewCustomerStateMessage
          message="Não foi possível carregar o mix por grupo deste cliente."
          tone="destructive"
        />
      </OverviewCustomerSectionCard>
    );
  }

  if (rows.length === 0) {
    return (
      <OverviewCustomerSectionCard title={title} className="border-muted" contentClassName="py-1">
        <OverviewCustomerStateMessage message="Nenhum grupo de produto disponível para este cliente." />
      </OverviewCustomerSectionCard>
    );
  }

  return (
    <OverviewCustomerSectionCard
      title={title}
      description={MIX_GRUPOS_DESCRIPTION}
      className="border-muted"
      contentClassName="space-y-4"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          {rows.length} grupo{rows.length === 1 ? "" : "s"} no mix
        </p>
        <Input
          type="search"
          placeholder="Buscar por grupo ou código"
          value={searchTerm}
          onChange={(event) => setSearchTerm(event.target.value)}
          className="max-w-sm"
          aria-label="Buscar grupos por nome ou código"
        />
      </div>
      <OverviewCustomerMixGruposTable rows={rows} searchTerm={searchTerm} />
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
  groups,
  isLoading,
  isError,
  stoppedRows = [],
  isStoppedLoading = false,
  isStoppedError = false,
}: OverviewCustomerDetailProductsPanelProps) {
  return (
    <div className="space-y-4">
      <MixGruposSection rows={groups} isLoading={isLoading} isError={isError} />
      <StoppedSection
        rows={stoppedRows}
        isLoading={isStoppedLoading}
        isError={isStoppedError}
      />
    </div>
  );
}
