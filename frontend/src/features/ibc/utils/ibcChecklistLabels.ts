import type {
  IbcChecklistItemDTO,
  IbcChecklistItemRespostaEsperada,
} from "../types/ibcChecklist.types";

export function labelRespostaSimNao(valor: IbcChecklistItemRespostaEsperada): string {
  return valor === "SIM" ? "Sim" : "Não";
}

export function labelBloqueanteSimNao(bloqueante: boolean | null): string {
  if (bloqueante == null) return "—";
  return bloqueante ? "Sim" : "Não";
}

export function labelTipoChecklistItem(tipo: IbcChecklistItemDTO["tipo"]): string {
  return tipo === "SIM_NAO" ? "Sim/não" : "Numérico";
}

/** Resumo operacional da regra do item (catálogo / lista). */
export function labelRegraChecklistItem(item: IbcChecklistItemDTO): string {
  if (item.tipo === "SIM_NAO") {
    const esperada = item.respostaEsperada ? labelRespostaSimNao(item.respostaEsperada) : "—";
    return `Esperado: ${esperada} · Bloqueante: ${labelBloqueanteSimNao(item.bloqueante)}`;
  }
  return item.critico ? "Crítico" : "—";
}