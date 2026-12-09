import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IBC_CARGAS_AGUARDANDO_ENTRADA_QUERY_KEY } from "../services/ibcRealtimeClient";
import { IBC_ENTRADAS_PATIO_QUERY_KEY } from "../services/ibcEntradaPatioService";
import { chegaramAMaisVendaService } from "../services/chegaramAMaisVendaService";
import { toError } from "../utils/toError";

function mensagem(busca: unknown, apontamento: unknown): string | null {
  if (busca) return toError(busca).message;
  if (apontamento) return toError(apontamento).message;
  return null;
}

export function useApontarVendaChegaramAMais(cardId: string) {
  const queryClient = useQueryClient();
  const [termo, setTermo] = useState("");
  const busca = termo.trim();
  const vendas = useQuery({
    queryKey: ["ibc", "chegaram-a-mais", "vendas", busca],
    queryFn: () => chegaramAMaisVendaService.buscar(busca),
    enabled: busca.length > 0,
  });
  const apontar = useMutation({
    mutationFn: (identificador: string) => chegaramAMaisVendaService.apontar(cardId, identificador),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: IBC_CARGAS_AGUARDANDO_ENTRADA_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: IBC_ENTRADAS_PATIO_QUERY_KEY }),
      ]);
    },
  });

  return {
    termo,
    setTermo,
    vendas: vendas.data ?? [],
    buscando: vendas.isFetching,
    apontando: apontar.isPending,
    aviso: mensagem(vendas.error, apontar.error),
    apontar: (identificador: string) => {
      apontar.mutate(identificador);
    },
  };
}
