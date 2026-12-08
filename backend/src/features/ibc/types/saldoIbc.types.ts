export const IBC_SALDO_TIPOS = ["DIVIDA", "CREDITO_RETORNO", "ABATIMENTO", "AJUSTE", "CREDITO_CONTAINER"] as const;

export type IbcSaldoTipo = (typeof IBC_SALDO_TIPOS)[number];

export type EscopoLeituraSaldoIbc =
  | { tipo: "todas" }
  | { tipo: "codRep"; codRep: number }
  | { tipo: "nenhum" };

export type LancamentoSaldoIbc = {
  id: string;
  tipo: IbcSaldoTipo;
  quantidade: number;
  codRep: number | null;
  codCli: string | null;
  cliente: string | null;
  numPed: string | null;
  ibcId: string | null;
  identificador: string | null;
  expedicaoIbcId: string | null;
  codCar: number | null;
  motivo: string | null;
  actorId: string;
  createdAt: Date;
};

export type NovoLancamentoSaldoIbc = Omit<LancamentoSaldoIbc, "id" | "createdAt">;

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
