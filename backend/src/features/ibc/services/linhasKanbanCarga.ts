import { comparePedidosOrdemEntrega } from "./comparePedidosOrdemEntrega";
import { isPedidoIbcElegivel } from "./isPedidoIbcElegivel";
import { vendedoresPorPedido } from "./vendedoresPorPedido";
import type { CargaPedidoIbcSnapshot } from "../types/IbcExpedicao.types";

export type LinhaKanbanCarga = {
  numPed: string;
  cliente: string;
  quantidadeIbcs: number;
  vendedor: string | null;
};

export function linhasKanbanCarga(
  pedidos: readonly CargaPedidoIbcSnapshot[],
  pedidosFechados: unknown,
): LinhaKanbanCarga[] {
  const vendedores = vendedoresPorPedido(pedidosFechados);
  return pedidos
    .filter(isPedidoIbcElegivel)
    .slice()
    .sort(comparePedidosOrdemEntrega)
    .map((pedido) => ({
      numPed: pedido.numPed,
      cliente: pedido.cliente,
      quantidadeIbcs: pedido.quantidadeEsperadaTotal,
      vendedor: vendedores.get(pedido.numPed) ?? null,
    }));
}
