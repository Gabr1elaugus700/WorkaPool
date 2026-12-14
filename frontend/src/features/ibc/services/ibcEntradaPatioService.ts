import { apiFetchJson } from "@/lib/apiFetch";
import type { EntradaPatioConcluida, EntradaPatioFilaItem } from "../types/ibcEntradaPatio.types";

export const IBC_ENTRADAS_PATIO_QUERY_KEY = ["ibc", "entradas-patio"] as const;

export type CadastrarChegaramAMaisInput = {
  dataLimite: string;
  homologado: boolean;
  grupoCodigo?: string | null;
};

export const ibcEntradaPatioService = {
  listar: (): Promise<EntradaPatioFilaItem[]> => apiFetchJson<EntradaPatioFilaItem[]>("/api/ibc/entradas-patio"),
  concluir: (ibcId: string): Promise<EntradaPatioConcluida> =>
    apiFetchJson<EntradaPatioConcluida>(`/api/ibc/${ibcId}/entrada-patio/concluir`, { method: "POST" }),
  vincularChecklist: (
    ibcId: string,
    checklistModeloId: string,
  ): Promise<{
    checklistModeloId: string;
    situacao: "ENTRADA_PATIO";
    vinculadoPorId: string;
    vinculadoEm: string;
  }> =>
    apiFetchJson(`/api/ibc/${ibcId}/entrada-patio/checklist`, {
      method: "POST",
      body: JSON.stringify({ checklistModeloId }),
    }),
  cadastrarStage: (
    stageId: string,
    input: { homologado: boolean; grupoCodigo?: string },
  ): Promise<{ stageId: string; ibcId: string; identificador: string }> =>
    apiFetchJson(`/api/ibc/stages-troca/${encodeURIComponent(stageId)}/cadastro`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  cadastrarChegaramAMais: (
    cardId: string,
    input: CadastrarChegaramAMaisInput,
  ): Promise<{ cardId: string; ibcId: string; identificador: string; entradaPatioIbcId: string }> =>
    apiFetchJson(`/api/ibc/entrar-chegaram-a-mais/${encodeURIComponent(cardId)}/cadastro`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
};
