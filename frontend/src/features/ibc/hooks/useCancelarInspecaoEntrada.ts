import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { conciliacaoViagemService } from "../services/conciliacaoViagemService";
import { IBC_CARGAS_AGUARDANDO_ENTRADA_QUERY_KEY } from "../services/ibcRealtimeClient";
import { IBC_ENTRADAS_PATIO_QUERY_KEY } from "../services/ibcEntradaPatioService";
import { toError } from "../utils/toError";

export function useCancelarInspecaoEntrada() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (codCar: number) => conciliacaoViagemService.cancelarInspecaoEntrada(codCar),
    onSuccess: async () => {
      toast.success("Inspeção e entrada canceladas. A viagem continua fechada.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: IBC_CARGAS_AGUARDANDO_ENTRADA_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: IBC_ENTRADAS_PATIO_QUERY_KEY }),
      ]);
    },
    onError: (err) => {
      toast.error(toError(err).message || "Não foi possível cancelar a inspeção e a entrada.");
    },
  });
}
