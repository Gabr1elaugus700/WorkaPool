import type { LancamentoSaldoIbc, SaldoClienteIbc, SaldoVendedorIbc } from "../types/saldoIbc.types";

function chaveDivida(lancamento: Pick<LancamentoSaldoIbc, "expedicaoIbcId" | "ibcId">): string {
  return `${lancamento.expedicaoIbcId ?? ""}:${lancamento.ibcId ?? ""}`;
}

/** Soma os lançamentos. Crédito de retorno tira a dívida da lista em aberto, sem apagar a linha. */
export function agregarSaldoIbc(lancamentos: readonly LancamentoSaldoIbc[]): SaldoVendedorIbc[] {
  const creditadas = new Set(
    lancamentos.filter((item) => item.tipo === "CREDITO_RETORNO").map(chaveDivida),
  );
  const vendedores = new Map<string, SaldoVendedorIbc & { clientesMap: Map<string, SaldoClienteIbc> }>();

  for (const item of lancamentos) {
    const chaveRep = item.codRep == null ? "" : String(item.codRep);
    const vendedor = vendedores.get(chaveRep) ?? {
      codRep: item.codRep,
      saldo: 0,
      clientes: [],
      clientesMap: new Map(),
    };
    vendedor.saldo += item.quantidade;
    const chaveCli = item.codCli ?? "";
    const cliente = vendedor.clientesMap.get(chaveCli) ?? {
      codCli: item.codCli,
      cliente: item.cliente?.trim() || "Cliente não informado",
      saldo: 0,
      dividasEmAberto: [],
    };
    cliente.saldo += item.quantidade;
    if (item.cliente?.trim()) cliente.cliente = item.cliente.trim();
    if (
      item.tipo === "DIVIDA"
      && item.ibcId
      && item.expedicaoIbcId
      && !creditadas.has(chaveDivida(item))
    ) {
      cliente.dividasEmAberto.push({
        ibcId: item.ibcId,
        identificador: item.identificador,
        numPed: item.numPed,
        codCar: item.codCar,
        expedicaoIbcId: item.expedicaoIbcId,
      });
    }
    vendedor.clientesMap.set(chaveCli, cliente);
    vendedores.set(chaveRep, vendedor);
  }

  return [...vendedores.values()]
    .map(({ clientesMap, ...vendedor }) => ({
      ...vendedor,
      clientes: [...clientesMap.values()].sort((a, b) => a.cliente.localeCompare(b.cliente, "pt-BR")),
    }))
    .sort((a, b) => {
      if (a.codRep == null) return 1;
      if (b.codRep == null) return -1;
      return a.codRep - b.codRep;
    });
}
