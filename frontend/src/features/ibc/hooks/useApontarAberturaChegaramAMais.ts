import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { IBC_CARGAS_AGUARDANDO_ENTRADA_QUERY_KEY } from "../services/ibcRealtimeClient";
import { chegaramAMaisEntradaService } from "../services/chegaramAMaisEntradaService";
import { toError } from "../utils/toError";

export function useApontarAberturaChegaramAMais(cardId: string) {
  const queryClient = useQueryClient();
  const [busca, setBusca] = useState("");
  const [termo, setTermo] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const query = useQuery({
    queryKey: ["ibc", "chegaram-a-mais", "aberturas", termo],
    queryFn: () => chegaramAMaisEntradaService.listarAberturas(termo ?? ""),
    enabled: termo != null,
  });
  const apontar = useMutation({
    mutationFn: (ibcId: string) => chegaramAMaisEntradaService.apontarAbertura(cardId, ibcId),
    onSuccess: async (resultado) => {
      setAviso(null);
      toast.success(`${resultado.identificador} entrou para inspeção`);
      await queryClient.invalidateQueries({ queryKey: IBC_CARGAS_AGUARDANDO_ENTRADA_QUERY_KEY });
    },
    onError: (err) => {
      setAviso(toError(err).message || "Falha ao apontar a abertura");
    },
  });

  return {
    busca,
    setBusca,
    aberturas: query.data?.aberturas ?? [],
    buscando: query.isFetching,
    buscou: termo != null && !query.isFetching,
    apontando: apontar.isPending,
    aviso: aviso ?? (query.isError ? toError(query.error).message : null),
    buscar: () => {
      setAviso(null);
      setTermo(busca);
    },
    apontar: (ibcId: string) => {
      void apontar.mutateAsync(ibcId);
    },
  };
}
