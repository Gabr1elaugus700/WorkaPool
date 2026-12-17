import { apiFetchJson } from "@/lib/apiFetch";
import type { AberturaPainel } from "../types/aberturaPainel.types";

export const aberturaPainelService = {
  listar: (): Promise<AberturaPainel> => apiFetchJson<AberturaPainel>("/api/ibc/aberturas"),
};
