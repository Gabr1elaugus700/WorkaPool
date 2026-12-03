import { comparePedidosOrdemEntrega } from "./comparePedidosOrdemEntrega";
import { isPedidoIbcElegivel } from "./isPedidoIbcElegivel";
import type { CargaPedidoIbcSnapshot } from "../types/IbcExpedicao.types";

export type ClienteDaCarga = {
  cliente: string;
  codCli: string | null;
};

/** Clientes dos pedidos elegíveis, na ordem de entrega, sem repetir o mesmo cliente. */
export function listClientesEmOrdemEntrega(
  pedidos: readonly CargaPedidoIbcSnapshot[],
): ClienteDaCarga[] {
  const ordenados = pedidos.filter(isPedidoIbcElegivel).slice().sort(comparePedidosOrdemEntrega);
  const vistos = new Set<string>();
  const clientes: ClienteDaCarga[] = [];
  for (const pedido of ordenados) {
    const chave = `${pedido.codCli ?? ""}\u0000${pedido.cliente}`;
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    clientes.push({ cliente: pedido.cliente, codCli: pedido.codCli });
  }
  return clientes;
}
