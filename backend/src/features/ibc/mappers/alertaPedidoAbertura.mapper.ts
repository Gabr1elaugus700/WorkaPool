import type { AlertaPedidoAberturaRecord } from "../repositories/AlertaPedidoAberturaRepository";

export type AlertaPedidoAberturaDto = {
  id: string;
  codCar: number;
  codCli: string;
  cliente: string;
  texto: string;
  fechadaEm: string;
};

export function toAlertaPedidoAberturaDto(
  row: AlertaPedidoAberturaRecord,
): AlertaPedidoAberturaDto {
  return {
    id: row.id,
    codCar: row.codCar,
    codCli: row.codCli,
    cliente: row.cliente,
    texto: row.texto,
    fechadaEm: row.fechadaEm.toISOString(),
  };
}
