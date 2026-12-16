export type AlertaPedidoAbertura = {
  id: string;
  codCar: number;
  codCli: string;
  cliente: string;
  texto: string;
  fechadaEm: string;
};

export type ListaAlertasPedidoAbertura = {
  alertas: AlertaPedidoAbertura[];
};

export type DispensaAlertaPedidoAbertura = {
  id: string;
  dispensadoEm: string;
};
