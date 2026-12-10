export type OverviewCustomerStoppedProduct = {
  productCode: string;
  productName: string;
  faturamentoHistorico: number;
  cicloSku: number;
  diasParado: number;
  ultimaCompra: string;
};

export type OverviewCustomerStoppedProductsResponse = {
  customerCode: number;
  products: OverviewCustomerStoppedProduct[];
};
