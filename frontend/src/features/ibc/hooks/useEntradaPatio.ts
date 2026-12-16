import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/auth/AuthContext";
import { ibcCadastroLabels } from "../utils/ibcCadastroLabels";
import { toError } from "../utils/toError";
import { IBC_CARGAS_AGUARDANDO_ENTRADA_QUERY_KEY } from "../services/ibcRealtimeClient";
import { IBC_ENTRADAS_PATIO_QUERY_KEY, ibcEntradaPatioService } from "../services/ibcEntradaPatioService";
import type { EntradaPatioConcluida } from "../types/ibcEntradaPatio.types";

function mensagemConclusao(result: EntradaPatioConcluida): string {
  if (result.aptidao === "APTO") return `${result.identificador} entrou no pátio: Apto`;
  const motivo = result.motivoInaptidao ? ibcCadastroLabels.motivoInaptidao[result.motivoInaptidao] : "Inapto";
  return `${result.identificador} entrou no pátio: Inapto · ${motivo}`;
}

export function useEntradaPatio() {
  const { user } = useAuth();
  const allowed = user?.role === "ADMIN" || user?.role === "ALMOX";
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: IBC_ENTRADAS_PATIO_QUERY_KEY,
    queryFn: ibcEntradaPatioService.listar,
    enabled: allowed,
  });
  const vincularChecklist = useMutation({
    mutationFn: (input: { ibcId: string; checklistModeloId: string }) =>
      ibcEntradaPatioService.vincularChecklist(input.ibcId, input.checklistModeloId),
    onSuccess: async () => {
      toast.success("Checklist de entrada vinculado");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: IBC_ENTRADAS_PATIO_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: IBC_CARGAS_AGUARDANDO_ENTRADA_QUERY_KEY }),
      ]);
    },
    onError: (err) => {
      toast.error(toError(err).message || "Falha ao vincular o checklist de entrada");
    },
  });
  const concluir = useMutation({
    mutationFn: ibcEntradaPatioService.concluir,
    onSuccess: async (result) => {
      toast.success(mensagemConclusao(result));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: IBC_ENTRADAS_PATIO_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: IBC_CARGAS_AGUARDANDO_ENTRADA_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: ["ibc", "pool"] }),
        queryClient.invalidateQueries({ queryKey: ["ibc", "alerts"] }),
      ]);
    },
    onError: (err) => {
      toast.error(toError(err).message || "Falha ao concluir a entrada");
    },
  });

  return { allowed, concluir, vincularChecklist, ...query };
}
