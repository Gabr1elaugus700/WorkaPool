import type { SugestaoStageTrocaDTO } from "../types/ibcExpedicao.types";

export type SelecaoPlacaStage = {
  grupoCodigo: string;
  homologado: boolean;
};

const SEM_CONSENSO: SelecaoPlacaStage = { grupoCodigo: "", homologado: true };

function mesmaPlaca(a: SugestaoStageTrocaDTO, b: SugestaoStageTrocaDTO): boolean {
  return a.grupoCodigo === b.grupoCodigo && a.homologado === b.homologado && a.universal === b.universal;
}

function selecao(sugestao: SugestaoStageTrocaDTO): SelecaoPlacaStage {
  if (sugestao.universal) return { grupoCodigo: "", homologado: false };
  return { grupoCodigo: sugestao.grupoCodigo ?? "", homologado: sugestao.homologado };
}

export const stageTrocaPlaca = {
  inicial(sugestoes: readonly SugestaoStageTrocaDTO[]): SelecaoPlacaStage {
    const primeira = sugestoes[0];
    if (!primeira || sugestoes.some((item) => !mesmaPlaca(item, primeira))) return SEM_CONSENSO;
    return selecao(primeira);
  },
  daSugestao: selecao,
};
