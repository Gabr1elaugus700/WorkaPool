import { apiFetchJson } from "@/lib/apiFetch";

export type VendaChegaramAMaisDTO = {
  ibcId: string;
  identificador: string;
  cliente: string | null;
  codRep: number | null;
  numPed: string | null;
};

export type VendaApontadaNoCardDTO = {
  cardId: string;
  ibcId: string;
  identificador: string;
  entradaPatioId: string;
  origem: "CHEGARAM_A_MAIS";
  codRep: number | null;
};

export const chegaramAMaisVendaService = {
  buscar(termo: string): Promise<VendaChegaramAMaisDTO[]> {
    const q = new URLSearchParams({ q: termo });
    return apiFetchJson<VendaChegaramAMaisDTO[]>(`/api/ibc/chegaram-a-mais/vendas?${q.toString()}`);
  },
  apontar(cardId: string, identificador: string): Promise<VendaApontadaNoCardDTO> {
    return apiFetchJson<VendaApontadaNoCardDTO>(
      `/api/ibc/entrar-chegaram-a-mais/${encodeURIComponent(cardId)}/venda`,
      {
        method: "POST",
        body: JSON.stringify({ identificador }),
      },
    );
  },
};
