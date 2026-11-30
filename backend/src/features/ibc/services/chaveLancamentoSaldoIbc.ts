import type { LancamentoSaldoIbc } from "../types/saldoIbc.types";

export function chaveLancamentoSaldoIbc(
  item: Pick<LancamentoSaldoIbc, "expedicaoIbcId" | "ibcId">,
): string {
  return `${item.expedicaoIbcId ?? ""}:${item.ibcId ?? ""}`;
}
