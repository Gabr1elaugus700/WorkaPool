import { apiFetchJson } from "@/lib/apiFetch";
import type { ListaSaldoIbc, PedidoLancamentoSaldo } from "../types/saldoIbc.types";

export const saldoIbcService = {
  listar: (): Promise<ListaSaldoIbc> => apiFetchJson<ListaSaldoIbc>("/api/ibc/saldo"),
  registrar: (pedido: PedidoLancamentoSaldo): Promise<{ ok: true }> =>
    apiFetchJson("/api/ibc/saldo/lancamentos", { method: "POST", body: JSON.stringify(pedido) }),
};
