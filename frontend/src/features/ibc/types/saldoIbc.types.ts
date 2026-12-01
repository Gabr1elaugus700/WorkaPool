export type DividaEmAberto = {
  ibcId: string;
  identificador: string | null;
  numPed: string | null;
  codCar: number | null;
  expedicaoIbcId: string;
};

export type SaldoClienteIbc = {
  codCli: string | null;
  cliente: string;
  saldo: number;
  dividasEmAberto: DividaEmAberto[];
};

export type SaldoVendedorIbc = {
  codRep: number | null;
  saldo: number;
  clientes: SaldoClienteIbc[];
};

export type ListaSaldoIbc = { vendedores: SaldoVendedorIbc[] };

export type PedidoLancamentoSaldo =
  | { tipo: "CREDITO_RETORNO"; ibcId: string; motivo: string }
  | { tipo: "ABATIMENTO"; codRep: number | null; codCli: string; quantidade: number; motivo: string }
  | { tipo: "AJUSTE"; codRep: number; codCli?: string | null; cliente?: string | null; quantidade: number; motivo: string };
