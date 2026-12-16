import { apiFetchJson } from "@/lib/apiFetch";
import type {
  DispensaAlertaPedidoAbertura,
  ListaAlertasPedidoAbertura,
} from "../types/alertaPedidoAbertura.types";

export const alertaPedidoAberturaService = {
  listar: (): Promise<ListaAlertasPedidoAbertura> =>
    apiFetchJson<ListaAlertasPedidoAbertura>("/api/ibc/alertas-pedido-abertura"),

  dispensar: (id: string): Promise<DispensaAlertaPedidoAbertura> =>
    apiFetchJson<DispensaAlertaPedidoAbertura>(
      `/api/ibc/alertas-pedido-abertura/${encodeURIComponent(id)}/dispensar`,
      { method: "POST" },
    ),
};
