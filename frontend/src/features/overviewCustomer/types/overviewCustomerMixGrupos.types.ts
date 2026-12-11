export type OverviewCustomerMixDerivacao = {
  derivationCode: string;
  quantity: number;
  volume: number;
  revenue: number;
  averagePrice: number;
  marginPercentWeightedByRevenue: number | null;
  lastPurchaseAt: string;
  revenueShareInGroup: number;
};

export type OverviewCustomerMixGrupo = {
  groupCode: string;
  groupName: string;
  quantity: number;
  volume: number;
  revenue: number;
  averagePrice: number;
  marginPercentWeightedByRevenue: number | null;
  lastPurchaseAt: string;
  revenueShare: number;
  derivacoes: OverviewCustomerMixDerivacao[];
};

export type OverviewCustomerMixGruposResponse = {
  customerCode: number;
  groups: OverviewCustomerMixGrupo[];
};
