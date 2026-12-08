import { pedidoCombinaComBusca } from "./pedidoCombinaComBusca";

type PedidoBuscavel = {
  numPed: string;
  cliente: string;
};

type CargaComPedidos<TPedido extends PedidoBuscavel> = {
  pedidos: readonly TPedido[];
};

/** Pedido sem número e sem cliente só combina quando a busca não restringe. */
const pedidoSemIdentificacao: PedidoBuscavel = { numPed: "", cliente: "" };

/**
 * Sem critério, toda carga permanece, inclusive a que ainda não tem pedido.
 * Com critério, a carga permanece quando algum pedido combina.
 * O resultado traz só esses pedidos. A carga recebida não é alterada.
 */
export function filtrarCargasPorPedidoOuCliente<
  TPedido extends PedidoBuscavel,
  TCarga extends CargaComPedidos<TPedido>,
>(cargas: readonly TCarga[], texto: string): TCarga[] {
  const visiveis: TCarga[] = [];
  const mantemCargaSemPedido = pedidoCombinaComBusca(
    pedidoSemIdentificacao,
    texto,
  );

  for (const carga of cargas) {
    if (carga.pedidos.length === 0) {
      if (mantemCargaSemPedido) {
        visiveis.push(carga);
      }
      continue;
    }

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
