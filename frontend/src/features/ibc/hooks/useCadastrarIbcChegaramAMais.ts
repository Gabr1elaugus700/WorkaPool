import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { IBC_CARGAS_AGUARDANDO_ENTRADA_QUERY_KEY } from "../services/ibcRealtimeClient";
import {
  ibcEntradaPatioService,
  type CadastrarChegaramAMaisInput,
} from "../services/ibcEntradaPatioService";
import { toError } from "../utils/toError";

export function useCadastrarIbcChegaramAMais(cardId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CadastrarChegaramAMaisInput) =>
      ibcEntradaPatioService.cadastrarChegaramAMais(cardId, input),
    onSuccess: async (result) => {
      toast.success(`${result.identificador} cadastrado. A inspeção abre nesta entrada.`);
      await queryClient.invalidateQueries({ queryKey: IBC_CARGAS_AGUARDANDO_ENTRADA_QUERY_KEY });
    },
    onError: (error) => {
      toast.error(toError(error).message || "Falha ao cadastrar o IBC");
    },
  });
}
