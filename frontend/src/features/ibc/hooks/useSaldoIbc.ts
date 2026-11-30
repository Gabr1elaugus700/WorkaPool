import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { saldoIbcService } from "../services/saldoIbcService";
import type { PedidoLancamentoSaldo } from "../types/saldoIbc.types";

const CHAVE = ["ibc", "saldo"] as const;

export function useSaldoIbc(enabled = true) {
  const queryClient = useQueryClient();
  const consulta = useQuery({ queryKey: CHAVE, queryFn: saldoIbcService.listar, enabled });
  const registro = useMutation({
    mutationFn: (pedido: PedidoLancamentoSaldo) => saldoIbcService.registrar(pedido),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CHAVE }),
  });
  return { ...consulta, registro };
}
