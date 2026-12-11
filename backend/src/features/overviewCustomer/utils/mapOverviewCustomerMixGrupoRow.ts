import type {
  OverviewCustomerMixGrupoDerivacaoRow,
  OverviewCustomerMixGrupoRow,
} from "../sync/materializeOverviewCustomerMixGrupos";

export type OverviewCustomerMixDerivacaoDTO = {
  derivationCode: string;
  quantity: number;
  volume: number;
  revenue: number;
  averagePrice: number;
  marginPercentWeightedByRevenue: number | null;
  lastPurchaseAt: string;
  revenueShareInGroup: number;
};

export type OverviewCustomerMixGrupoDTO = {
  groupCode: string;
  groupName: string;
  quantity: number;
  volume: number;
  revenue: number;
  averagePrice: number;
  marginPercentWeightedByRevenue: number | null;
  lastPurchaseAt: string;
  revenueShare: number;
  derivacoes: OverviewCustomerMixDerivacaoDTO[];
};

// Snapshot rows carry component sums used for re-aggregation (WOR-104). The HTTP
// edge must not leak those, so the mapper keeps only the contract fields.
export function mapOverviewCustomerMixGrupoRow(
  row: OverviewCustomerMixGrupoRow,
): OverviewCustomerMixGrupoDTO {
  return {
    groupCode: row.groupCode,
    groupName: row.groupName,
    quantity: row.quantity,
    volume: row.volume,
    revenue: row.revenue,
    averagePrice: row.averagePrice,
    marginPercentWeightedByRevenue: row.marginPercentWeightedByRevenue,
    lastPurchaseAt: row.lastPurchaseAt,
    revenueShare: row.revenueShare,
    derivacoes: row.derivacoes.map(mapOverviewCustomerMixDerivacaoRow),
  };
}

function mapOverviewCustomerMixDerivacaoRow(
  row: OverviewCustomerMixGrupoDerivacaoRow,
): OverviewCustomerMixDerivacaoDTO {
  return {
    derivationCode: row.derivationCode,
    quantity: row.quantity,
    volume: row.volume,
    revenue: row.revenue,
    averagePrice: row.averagePrice,
    marginPercentWeightedByRevenue: row.marginPercentWeightedByRevenue,
    lastPurchaseAt: row.lastPurchaseAt,
    revenueShareInGroup: row.revenueShareInGroup,
  };
}
