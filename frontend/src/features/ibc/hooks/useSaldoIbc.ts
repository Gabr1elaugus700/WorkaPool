import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { saldoIbcService } from "../services/saldoIbcService";
import type { PedidoLancamentoSaldo } from "../types/saldoIbc.types";

const CHAVE = ["ibc", "saldo"] as const;

export function useSaldoIbc(enabled = true) {
  return useQuery({ queryKey: CHAVE, queryFn: saldoIbcService.listar, enabled });
}

export function useRegistrarSaldoIbc() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (pedido: PedidoLancamentoSaldo) => saldoIbcService.registrar(pedido),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CHAVE }),
  });
}
