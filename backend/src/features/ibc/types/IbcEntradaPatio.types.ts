import type { IbcMotivoInaptidao, IbcTipoCadastro } from "./IbcCadastro.types";
import type { IbcCustodiaValue } from "./IbcExpedicao.types";
import type { IbcChecklistMomento } from "../utils/ibcChecklistMomento";

export type EntradaPatioOrigem = "RETORNO" | "TROCA" | "CHEGARAM_A_MAIS";

export type EntradaPatioStatus = "PENDENTE" | "CONCLUIDA";

/** Estado do IBC lido com a linha travada, antes de abrir a entrada. */
export type IbcParaAbrirEntrada = {
  id: string;
  identificador: string;
  baixadoEm: Date | null;
  custodia: IbcCustodiaValue;
  aptidao: "APTO" | "INAPTO";
  motivoInaptidao: IbcMotivoInaptidao | null;
  dataLimite: Date | null;
  tipoCadastro: IbcTipoCadastro;
  aquisicao: "COMPRA" | "TROCA";
};

export type AbrirEntradaPersistencia = {
  origem: EntradaPatioOrigem;
  abertoPorId: string;
  abertoEm: Date;
  motivoInaptidao: IbcMotivoInaptidao;
};

export type DecidirAberturaEntrada = (
  ibc: IbcParaAbrirEntrada | null,
  jaPendente: boolean,
) => AbrirEntradaPersistencia;

export type EntradaPatioAberta = {
  id: string;
  ibcId: string;
  identificador: string;
  origem: EntradaPatioOrigem;
  status: "PENDENTE";
  abertoEm: Date;
  custodia: "ENTRADA";
  aptidao: "INAPTO";
  motivoInaptidao: IbcMotivoInaptidao;
};

export type ChecklistDaEntrada = {
  checklistModeloId: string;
  nome: string;
};

export type InspecaoDaEntrada = {
  checklistModeloId: string;
  resultado: "APROVADA" | "REPROVADA";
  inspecionadoEm: Date;
};

export type EntradaParaConcluir = {
  id: string;
  ibcId: string;
  identificador: string;
  baixadoEm: Date | null;
  dataLimite: Date | null;
  motivoInaptidao: IbcMotivoInaptidao | null;
  checklistsAtivos: ChecklistDaEntrada[];
  inspecoes: InspecaoDaEntrada[];
};

export type DecidirConclusaoEntrada = (entrada: EntradaParaConcluir | null) => ConclusaoEntradaPersistencia;

export type ConclusaoEntradaPersistencia = {
  entradaId: string;
  concluidoPorId: string;
  concluidoEm: Date;
  aptidao: "APTO" | "INAPTO";
  motivoInaptidao: IbcMotivoInaptidao | null;
};

export type EntradaPatioConcluida = {
  id: string;
  ibcId: string;
  identificador: string;
  custodia: "PATIO";
  aptidao: "APTO" | "INAPTO";
  motivoInaptidao: IbcMotivoInaptidao | null;
  concluidoEm: Date;
};

export type EscolhaChecklistEntrada = "vincular" | "substituir" | "nenhuma";

export type OpcaoChecklistEntrada = {
  checklistModeloId: string;
  nome: string;
};

export type EntradaPatioFilaItem = {
  id: string;
  ibcId: string;
  identificador: string;
  origem: EntradaPatioOrigem;
  abertoEm: Date;
  motivoInaptidao: IbcMotivoInaptidao | null;
  checklists: Array<ChecklistDaEntrada & { inspecionada: boolean }>;
  escolha: EscolhaChecklistEntrada;
  sugestaoChecklistModeloId: string | null;
  opcoesChecklist: OpcaoChecklistEntrada[];
};

/** Linha pendente como a persistência a lê. A escolha do checklist fica no caso de uso. */
export type EntradaPendenteLida = {
  id: string;
  ibcId: string;
  identificador: string;
  origem: EntradaPatioOrigem;
  abertoEm: Date;
  motivoInaptidao: IbcMotivoInaptidao | null;
  inspecionados: readonly string[];
  vinculos: VinculoChecklistEntradaLido[];
  padroes: ModeloChecklistEntrada[];
  catalogo: ModeloChecklistEntrada[];
};

export type ModeloChecklistEntrada = {
  checklistModeloId: string;
  nome: string;
  ativo: boolean;
  tipo: "IBC" | "VISTORIA";
  momentos: IbcChecklistMomento[];
};

export type VinculoChecklistEntradaLido = ModeloChecklistEntrada & {
  vinculadoEm: Date;
  vinculadoPorId: string;
};

/** Checklist de entrada já no IBC. WOR-108 lê `vinculadoEm` e `inspecionada`. */
export type ChecklistDeEntradaVinculado = {
  checklistModeloId: string;
  nome: string;
  vinculadoEm: Date;
  inspecionada: boolean;
};

export type EntradaParaEscolhaChecklist = {
  abertoEm: Date;
  checklistsDeEntrada: readonly ChecklistDeEntradaVinculado[];
};

/** Fatos que a escolha lê. O comando pede o modelo à parte, em `modeloSolicitado`. */
export type FatosChecklistEntrada = {
  entrada: { abertoEm: Date; inspecionados: readonly string[] };
  vinculos: readonly VinculoChecklistEntradaLido[];
  padroes: readonly ModeloChecklistEntrada[];
  catalogo: readonly ModeloChecklistEntrada[];
};

export type ContextoChecklistEntrada = {
  ibcId: string;
  baixadoEm: Date | null;
  entrada: { id: string; abertoEm: Date; inspecionados: readonly string[] } | null;
  vinculos: VinculoChecklistEntradaLido[];
  padroes: ModeloChecklistEntrada[];
  catalogo: ModeloChecklistEntrada[];
  modeloSolicitado: ModeloChecklistEntrada | null;
};

export type ChecklistEntradaGravado = {
  ibcId: string;
  checklistModeloId: string;
  situacao: "ENTRADA_PATIO";
  vinculadoPorId: string;
  vinculadoEm: Date;
};

export type DefinicaoChecklistEntrada =
  | { acao: "criar"; gravado: ChecklistEntradaGravado }
  | { acao: "substituir"; removerChecklistModeloId: string; gravado: ChecklistEntradaGravado }
  | { acao: "manter"; gravado: ChecklistEntradaGravado };

export type EscolhaChecklistEntradaCard = {
  escolha: EscolhaChecklistEntrada;
  sugestaoChecklistModeloId: string | null;
  opcoesChecklist: OpcaoChecklistEntrada[];
};
