import { ibcChecklistMomento } from "../utils/ibcChecklistMomento";
import type {
  ContextoChecklistEntrada,
  EntradaParaEscolhaChecklist,
  EscolhaChecklistEntrada,
  EscolhaChecklistEntradaCard,
  ModeloChecklistEntrada,
} from "../types/IbcEntradaPatio.types";

type ModeloElegivel = Pick<ModeloChecklistEntrada, "ativo" | "tipo" | "momentos">;

export function ehChecklistDeEntrada(modelo: ModeloElegivel): boolean {
  return modelo.tipo === "IBC" && modelo.ativo && modelo.momentos.includes(ibcChecklistMomento.entradaPatio);
}

export function classificarEscolhaChecklistEntrada(
  entrada: EntradaParaEscolhaChecklist,
): EscolhaChecklistEntrada {
  if (entrada.checklistsDeEntrada.length === 0) return "vincular";
  return nenhumaComChecklistDeEntrada(entrada);
}

/**
 * WOR-107 devolve `nenhuma` para qualquer checklist de entrada já vinculado.
 * WOR-108 reclassifica para `substituir` o caso de exatamente um vínculo desta
 * entrada pendente (`vinculadoEm` em ou depois de `abertoEm`) sem inspeção
 * desta entrada nesse checklist. Permanecem `nenhuma`: vínculo anterior à
 * abertura, inspeção desta entrada e mais de um checklist de entrada.
 */
export function nenhumaComChecklistDeEntrada(entrada: EntradaParaEscolhaChecklist): "nenhuma" {
  if (entrada.checklistsDeEntrada.length === 0) return "nenhuma";
  return "nenhuma";
}

export function decidirChecklistEntrada(
  contexto: ContextoChecklistEntrada & { entrada: NonNullable<ContextoChecklistEntrada["entrada"]> },
): EscolhaChecklistEntradaCard {
  const inspecionados = new Set(contexto.entrada.inspecionados);
  const checklistsDeEntrada = contexto.vinculos.filter(ehChecklistDeEntrada).map((vinculo) => ({
    checklistModeloId: vinculo.checklistModeloId,
    nome: vinculo.nome,
    vinculadoEm: vinculo.vinculadoEm,
    inspecionada: inspecionados.has(vinculo.checklistModeloId),
  }));
  const escolha = classificarEscolhaChecklistEntrada({
    abertoEm: contexto.entrada.abertoEm,
    checklistsDeEntrada,
  });
  const vinculados = new Set(contexto.vinculos.map((vinculo) => vinculo.checklistModeloId));
  const opcoesChecklist = contexto.catalogo
    .filter((modelo) => ehChecklistDeEntrada(modelo) && !vinculados.has(modelo.checklistModeloId))
    .map((modelo) => ({ checklistModeloId: modelo.checklistModeloId, nome: modelo.nome }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  const opcaoIds = new Set(opcoesChecklist.map((opcao) => opcao.checklistModeloId));
  const padroesElegiveis = [
    ...new Set(
      contexto.padroes
        .map((padrao) => padrao.checklistModeloId)
        .filter((checklistModeloId) => opcaoIds.has(checklistModeloId)),
    ),
  ];
  const sugestaoChecklistModeloId =
    escolha === "vincular" && padroesElegiveis.length === 1 ? padroesElegiveis[0] : null;
  return { escolha, sugestaoChecklistModeloId, opcoesChecklist };
}
