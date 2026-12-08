const ORDEM = ["ENTRADA_PATIO", "SAIDA_VIAGEM", "CADASTRO", "CONVERSAO"] as const;

export type IbcChecklistMomento = (typeof ORDEM)[number];

export const ibcChecklistMomento = {
  entradaPatio: "ENTRADA_PATIO" as const,
  ordem: ORDEM,
  ordenar(momentos: readonly IbcChecklistMomento[]): IbcChecklistMomento[] {
    const presentes = new Set(momentos);
    return ORDEM.filter((momento) => presentes.has(momento));
  },
};
