import type {
  CreateIbcChecklistInput,
  IbcChecklistItemDTO,
  IbcChecklistMomento,
  IbcChecklistSummaryDTO,
  IbcChecklistVinculoDTO,
} from "../types/ibcChecklist.types";

export const IBC_CHECKLIST_MOMENTO_ORDEM = [
  "ENTRADA_PATIO",
  "SAIDA_VIAGEM",
  "CADASTRO",
  "CONVERSAO",
] as const satisfies readonly IbcChecklistMomento[];

export const ibcChecklistMomentoLabel: Record<IbcChecklistMomento, string> = {
  ENTRADA_PATIO: "Entrada no pátio",
  SAIDA_VIAGEM: "Saída de viagem",
  CADASTRO: "Cadastro",
  CONVERSAO: "Conversão / Mudança de produto",
};

export const CHECKLIST_AVULSO_AJUDA =
  "Um checklist sem momento é avulso: fica disponível só na inspeção manual e não é exigido na Entrada no pátio.";

export function ordenarMomentosChecklist(momentos: readonly IbcChecklistMomento[]): IbcChecklistMomento[] {
  const presentes = new Set(momentos);
  return IBC_CHECKLIST_MOMENTO_ORDEM.filter((momento) => presentes.has(momento));
}

export type IbcChecklistForm = {
  nome: string;
  notaMinimaCritico: string;
  mediaMinima: string;
  itensIds: string[];
  momentos: IbcChecklistMomento[];
};

/** Nota de 0 a 10; aceita vírgula decimal (pt-BR). Retorna null quando inválida. */
export function parseNotaMinima(valor: string): number | null {
  const normalizado = valor.trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(normalizado)) return null;
  const nota = Number(normalizado);
  return nota >= 0 && nota <= 10 ? nota : null;
}

export function moveItem(ids: string[], index: number, direcao: "up" | "down"): string[] {
  const destino = direcao === "up" ? index - 1 : index + 1;
  if (index < 0 || index >= ids.length || destino < 0 || destino >= ids.length) return ids;
  const copia = [...ids];
  [copia[index], copia[destino]] = [copia[destino], copia[index]];
  return copia;
}

export function checklistTemItemNumerico(
  catalogo: IbcChecklistItemDTO[],
  itensIds: string[],
): boolean {
  const porId = new Map(catalogo.map((item) => [item.id, item]));
  return itensIds.some((id) => porId.get(id)?.tipo === "NUMERICO");
}

export function listItensDisponiveis(
  itens: IbcChecklistItemDTO[],
  idsNoChecklist: string[],
): IbcChecklistItemDTO[] {
  const presentes = new Set(idsNoChecklist);
  return itens.filter((item) => item.ativo && !presentes.has(item.id));
}

export function listChecklistsDisponiveisParaVinculo(
  checklists: IbcChecklistSummaryDTO[],
  vinculos: IbcChecklistVinculoDTO[],
): IbcChecklistSummaryDTO[] {
  const vinculados = new Set(vinculos.map((vinculo) => vinculo.checklistModeloId));
  return checklists
    .filter((checklist) => checklist.ativo && !vinculados.has(checklist.id))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

/** Monta o payload da API; null enquanto o formulário estiver incompleto ou inválido. */
export function buildChecklistPayload(
  form: IbcChecklistForm,
  catalogo: IbcChecklistItemDTO[],
): CreateIbcChecklistInput | null {
  const nome = form.nome.trim();
  if (!nome || form.itensIds.length === 0) {
    return null;
  }

  const exigeMinimas = checklistTemItemNumerico(catalogo, form.itensIds);
  const momentos = ordenarMomentosChecklist(form.momentos);
  if (!exigeMinimas) {
    return { nome, notaMinimaCritico: null, mediaMinima: null, itensIds: [...form.itensIds], momentos };
  }

  const notaMinimaCritico = parseNotaMinima(form.notaMinimaCritico);
  const mediaMinima = parseNotaMinima(form.mediaMinima);
  if (notaMinimaCritico === null || mediaMinima === null) {
    return null;
  }
  return { nome, notaMinimaCritico, mediaMinima, itensIds: [...form.itensIds], momentos };
}

const notaToInput = (nota: number | null) => (nota === null ? "" : String(nota).replace(".", ","));

export function formFromChecklist(checklist: {
  nome: string;
  notaMinimaCritico: number | null;
  mediaMinima: number | null;
  itens: Array<{ itemId: string; ordem: number }>;
  momentos: IbcChecklistMomento[];
}): IbcChecklistForm {
  return {
    nome: checklist.nome,
    notaMinimaCritico: notaToInput(checklist.notaMinimaCritico),
    mediaMinima: notaToInput(checklist.mediaMinima),
    itensIds: [...checklist.itens].sort((a, b) => a.ordem - b.ordem).map((item) => item.itemId),
    momentos: ordenarMomentosChecklist(checklist.momentos),
  };
}
