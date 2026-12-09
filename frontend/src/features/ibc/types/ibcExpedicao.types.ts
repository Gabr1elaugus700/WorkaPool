import type { EntradaPatioFilaItem } from "./ibcEntradaPatio.types";

/**
 * Alocação ativa (espelha AlocacaoIbcRecord serializado em JSON).
 */
export type AlocacaoIbcDTO = {
  id: string;
  ibcId: string;
  cargaId: string;
  /** Vazio na saída. O pedido só nasce na volta. */
  numPed: string | null;
  alocadoPorId: string;
  alocadoEm: string;
  expedicaoIbcId: string | null;
  identificador: string;
};

/** Resumo compartilhado entre lista e detalhe (espelha CargaExpedicaoListItem do backend). */
type CargaExpedicaoResumoDTO = {
  id: string;
  codCar: number;
  destino: string;
  previsaoSaida: string;
  quantidadeAlocada: number;
  quantidadeEsperadaTotal: number;
  temExpedicao: boolean;
  podeFecharExpedicao: boolean;
};

/** Item da lista: só cargas FECHADA com pedidos IBC aguardando expedição. */
export type CargaExpedicaoListItemDTO = CargaExpedicaoResumoDTO & {
  situacao: "FECHADA";
  quantidadePedidos: number;
  clientes: CargaEmViagemClienteDTO[];
  linhas: CargaKanbanLinhaDTO[];
};

/**
 * Pedido da foto no detalhe. A tela não monta card por pedido:
 * misto e inválido viram alerta; a soma fica em `quantidadeEsperadaTotal`.
 */
export type PedidoIbcPreparacaoDTO = {
  numPed: string;
  cliente: string;
  quantidadeAlocada: number;
  quantidadeEsperadaTotal: number;
  quantidadeEsperadaVenda: number;
  quantidadeEsperadaEmprestimo: number;
  ibcInvalido: boolean;
  alocacoes: AlocacaoIbcDTO[];
};

/**
 * Pedido cujo grupo não tem configuração de placa. A carga segue; só o universal atende.
 * GET do detalhe e 201 da alocação.
 */
export type AvisoPedidoGrupoSemConfigDTO = {
  code: "IBC_PEDIDO_GRUPO_SEM_CONFIG";
  numPed: string;
  gruposCodigo: string[];
  message: string;
};

/** GET /api/ibc/cargas-expedicao/:codCar — só carga FECHADA com foto de pedidos IBC. */
export type CargaExpedicaoDetalheDTO = CargaExpedicaoResumoDTO & {
  situacao: "FECHADA";
  pedidos: PedidoIbcPreparacaoDTO[];
  /** Vínculos da carga, com ou sem pedido. A lista da preparação lê daqui. */
  alocacoes: AlocacaoIbcDTO[];
  avisos: AvisoPedidoGrupoSemConfigDTO[];
};

/** Container da paleta. GET /api/ibc/cargas-expedicao/:codCar/containers */
export type ContainerPaletaDTO = {
  identificador: string;
  alocacaoId: string | null;
  grupoCodigo: string | null;
  corHex: string | null;
  universal: boolean;
  homologado: boolean;
};

/** Placa configurada para um grupo da carga. */
export type PlacaGrupoPaletaDTO = {
  grupoCodigo: string;
  sigla: string;
  corHex: string;
  grupoDescricao: string | null;
};

/** GET /api/ibc/cargas-expedicao/:codCar/containers */
export type ContainersCargaDTO = {
  grupos: PlacaGrupoPaletaDTO[];
  vinculados: ContainerPaletaDTO[];
  disponiveis: ContainerPaletaDTO[];
};

/** Envelope opcional de GET /cargas-expedicao */
export type ListCargasExpedicaoResponseDTO = {
  cargas: CargaExpedicaoListItemDTO[];
};

export type CreateAlocacaoIbcInput = {
  codCar: number;
  identificador: string;
};

export type CreateAlocacaoIbcResultDTO = {
  alocacao: AlocacaoIbcDTO;
  quantidadeAlocada: number;
  quantidadeEsperadaTotal: number;
  avisos: AvisoPedidoGrupoSemConfigDTO[];
};

export type FecharExpedicaoIbcInput = {
  codCar: number;
};

export type FecharExpedicaoIbcResultDTO = {
  id: string;
  cargaId?: string;
  fechadoPorId?: string;
  fechadoEm?: string;
  ibcsEmViagem?: number;
};

export type CargaKanbanLinhaDTO = {
  numPed: string;
  cliente: string;
  quantidadeIbcs: number;
  vendedor: string | null;
};

export type CargaEmViagemClienteDTO = {
  cliente: string;
  codCli: string | null;
};

/** GET /api/ibc/expedicoes/em-viagem */
export type CargaEmViagemListItemDTO = {
  codCar: number;
  destino: string;
  situacao: string;
  previsaoSaida: string;
  fechadoEm: string;
  quantidadePedidos: number;
  quantidadeIbcs: number;
  quantidadeIbcsEmViagem: number;
  clientes: CargaEmViagemClienteDTO[];
  linhas: CargaKanbanLinhaDTO[];
};

export type ListCargasEmViagemResponseDTO = {
  cargas: CargaEmViagemListItemDTO[];
};

/** Card anônimo de Chegaram a mais. Ainda sem IBC e sem resolução. */
export type EntradaChegaramAMaisDTO = {
  id: string;
  ordem: number;
  criadoEm: string;
};

/** GET /api/ibc/expedicoes/aguardando-entrada — carga com entrada de pátio ainda pendente. */
export type CargaAguardandoEntradaListItemDTO = {
  codCar: number;
  destino: string;
  situacao: string;
  previsaoSaida: string;
  viagemFechadaEm: string;
  quantidadeIbcs: number;
  entradas: EntradaPatioFilaItem[];
  stages?: StageTrocaEntradaDTO[];
  chegaramAMais?: EntradaChegaramAMaisDTO[];
};

/** IBC ainda no cliente, só para preencher a placa do stage. Não vincula o identificador. */
export type SugestaoStageTrocaDTO = {
  identificador: string;
  grupoCodigo: string | null;
  homologado: boolean;
  corHex: string | null;
  universal: boolean;
};

export type StageTrocaEntradaDTO = {
  id: string;
  codCar: number;
  identificadorFicou: string | null;
  cliente: string | null;
  codCli: string | null;
  numPed: string | null;
  origem: "TROCA" | "CHEGARAM_A_MAIS";
  /** Ausente em payload antigo: o card trata como lista vazia. */
  sugestoes?: SugestaoStageTrocaDTO[];
};

export type ListCargasAguardandoEntradaResponseDTO = {
  cargas: CargaAguardandoEntradaListItemDTO[];
};

/** GET /api/ibc/expedicoes/:codCar/relatorio-viagem — um bloco por pedido. */
export type RelatorioViagemBlocoDTO = {
  codCli: string | null;
  cliente: string;
  numPed: string;
  quantidadeEsperada: number;
  incluso: boolean;
  checklist: { identificador: string; produto: string | null }[];
};

export type RelatorioViagemDTO = {
  codCar: number;
  fechadoEm: string;
  destino: string;
  placa: string | null;
  totalIbcs: number;
  totalClientes: number;
  blocos: RelatorioViagemBlocoDTO[];
};

export type IbcRealtimeNotification = {
  event: "CARGA_FECHADA";
  cargaId: string;
  codCar: number;
};
