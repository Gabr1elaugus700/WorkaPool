import { apiFetchJson } from "@/lib/apiFetch";

export type AberturaChegaramAMaisDTO = {
  ibcId: string;
  identificador: string;
  codCli: string | null;
  cliente: string | null;
  numPed: string | null;
};

export type AberturaChegaramAMaisApontadaDTO = {
  cardId: string;
  ibcId: string;
  identificador: string;
  entradaPatioId: string;
  origem: "CHEGARAM_A_MAIS";
  resolucao: "ABERTURA";
};

export const chegaramAMaisEntradaService = {
  listarAberturas: (busca: string): Promise<{ aberturas: AberturaChegaramAMaisDTO[] }> => {
    const params = new URLSearchParams();
    const termo = busca.trim();
    if (termo.length > 0) params.set("busca", termo);
    const query = params.toString();
    return apiFetchJson(`/api/ibc/chegaram-a-mais/aberturas${query.length > 0 ? `?${query}` : ""}`);
  },
  apontarAbertura: (cardId: string, ibcId: string): Promise<AberturaChegaramAMaisApontadaDTO> =>
    apiFetchJson(`/api/ibc/entrar-chegaram-a-mais/${encodeURIComponent(cardId)}/abertura`, {
      method: "POST",
      body: JSON.stringify({ ibcId }),
    }),
};
