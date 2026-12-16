import { apiFetchJson } from "@/lib/apiFetch";
import type { MotivoPerda } from "../types/orderLoss.types";

export interface SaveMotivoPerdaInput {
  nome?: string;
  ordem?: number;
  ativo?: boolean;
}

export const motivosPerdaService = {
  list: (somenteAtivos: boolean): Promise<MotivoPerda[]> => {
    const query = somenteAtivos ? "?ativos=true" : "";
    return apiFetchJson<MotivoPerda[]>(`/api/motivos-perda${query}`);
  },

  create: (input: SaveMotivoPerdaInput): Promise<MotivoPerda> => {
    return apiFetchJson<MotivoPerda>("/api/motivos-perda", {
      method: "POST",
      body: JSON.stringify({ nome: input.nome, ordem: input.ordem }),
    });
  },

  update: (id: string, input: SaveMotivoPerdaInput): Promise<MotivoPerda> => {
    return apiFetchJson<MotivoPerda>(`/api/motivos-perda/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  },

  remove: (id: string): Promise<void> => {
    return apiFetchJson<void>(`/api/motivos-perda/${id}`, { method: "DELETE" });
  },
};
