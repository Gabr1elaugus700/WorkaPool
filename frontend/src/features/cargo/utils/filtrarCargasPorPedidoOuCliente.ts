import { pedidoCombinaComBusca } from "./pedidoCombinaComBusca";

type PedidoBuscavel = {
  numPed: string;
  cliente: string;
};

type CargaComPedidos<TPedido extends PedidoBuscavel> = {
  pedidos: readonly TPedido[];
};

/**
 * A carga permanece quando algum pedido dela combina com o texto.
 * O resultado traz só esses pedidos. A carga recebida não é alterada.
 */
export function filtrarCargasPorPedidoOuCliente<
  TPedido extends PedidoBuscavel,
  TCarga extends CargaComPedidos<TPedido>,
>(cargas: readonly TCarga[], texto: string): TCarga[] {
  const visiveis: TCarga[] = [];

  for (const carga of cargas) {
    const pedidos = carga.pedidos.filter((pedido) =>
      pedidoCombinaComBusca(pedido, texto),
    );

    if (pedidos.length === 0) {
      continue;
    }

    if (pedidos.length === carga.pedidos.length) {
      visiveis.push(carga);
      continue;
    }

    visiveis.push({ ...carga, pedidos });
  }

  return visiveis;
}
