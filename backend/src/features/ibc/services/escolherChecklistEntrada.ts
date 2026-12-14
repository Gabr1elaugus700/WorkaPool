import { ibcChecklistMomento } from "../utils/ibcChecklistMomento";
import type {
  EntradaParaEscolhaChecklist,
  EscolhaChecklistEntrada,
  EscolhaChecklistEntradaCard,
  FatosChecklistEntrada,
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
  return escolherQuandoHaChecklistDeEntrada(entrada);
}

/** Chamada quando já existe checklist de entrada. `vincular` não sai daqui. */
export function escolherQuandoHaChecklistDeEntrada(
  entrada: EntradaParaEscolhaChecklist,
): Exclude<EscolhaChecklistEntrada, "vincular"> {
  if (entrada.checklistsDeEntrada.length !== 1) return "nenhuma";
  const checklist = entrada.checklistsDeEntrada[0];
  if (!checklist) return "nenhuma";
  if (checklist.vinculadoEm.getTime() < entrada.abertoEm.getTime()) return "nenhuma";
  if (checklist.inspecionada) return "nenhuma";
  return "substituir";
}

export function decidirChecklistEntrada(fatos: FatosChecklistEntrada): EscolhaChecklistEntradaCard {
  const inspecionados = new Set(fatos.entrada.inspecionados);
  const checklistsDeEntrada = fatos.vinculos.filter(ehChecklistDeEntrada).map((vinculo) => ({
    checklistModeloId: vinculo.checklistModeloId,
    nome: vinculo.nome,
    vinculadoEm: vinculo.vinculadoEm,
    inspecionada: inspecionados.has(vinculo.checklistModeloId),
  }));
  const escolha = classificarEscolhaChecklistEntrada({
    abertoEm: fatos.entrada.abertoEm,
    checklistsDeEntrada,
  });
  const vinculados = new Set(fatos.vinculos.map((vinculo) => vinculo.checklistModeloId));
  const atualId = escolha === "substituir" ? checklistsDeEntrada[0]?.checklistModeloId : undefined;
  const opcoesChecklist = fatos.catalogo
    .filter(
      (modelo) =>
        ehChecklistDeEntrada(modelo) &&
        (modelo.checklistModeloId === atualId || !vinculados.has(modelo.checklistModeloId)),
    )
    .map((modelo) => ({ checklistModeloId: modelo.checklistModeloId, nome: modelo.nome }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  const opcaoIds = new Set(opcoesChecklist.map((opcao) => opcao.checklistModeloId));
  const padroesElegiveis = [
    ...new Set(
      fatos.padroes
        .map((padrao) => padrao.checklistModeloId)
        .filter((checklistModeloId) => opcaoIds.has(checklistModeloId)),
    ),
  ];
  const sugestaoChecklistModeloId =
    escolha === "vincular" && padroesElegiveis.length === 1 ? padroesElegiveis[0] : null;
  return { escolha, sugestaoChecklistModeloId, opcoesChecklist };
}
