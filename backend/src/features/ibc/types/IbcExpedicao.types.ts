export type IbcAptidaoValue = "APTO" | "INAPTO";

export type IbcCustodiaValue = "PATIO" | "EM_VIAGEM" | "ENTRADA" | "CLIENTE";

export type IbcRecord = {
  id: string;
  identificador: string;
  aptidao: IbcAptidaoValue;
  custodia: IbcCustodiaValue;
  dataLimite: Date | null;
  createdAt: Date;
  /** Preenchido quando este IBC já foi origem de conversão ou mudança de produto. */
  convertedToContainerId: string | null;
  /** Container universal: atende qualquer grupo da carga. */
  universal: boolean;
  /** Grupo da configuração. Nulo no universal e no legado sem produto. */
  grupoCodigo: string | null;
};

/** Leitura de placa para a paleta da Preparação. */
export type IbcPlacaPaleta = {
  identificador: string;
  prefixo: string | null;
  universal: boolean;
  grupoCodigo: string | null;
  corHex: string | null;
};

export type IbcVinculadoPaleta = IbcPlacaPaleta & {
  alocacaoId: string;
};

/** Candidato ainda não filtrado pela compatibilidade e pela data limite. */
export type IbcCandidatoPaleta = IbcPlacaPaleta & {
  aptidao: IbcAptidaoValue;
  custodia: IbcCustodiaValue;
  dataLimite: Date | null;
  baixadoEm: Date | null;
  convertedToContainerId: string | null;
};

export type PlacaGrupoPaleta = {
  grupoCodigo: string;
  sigla: string;
  corHex: string;
};

/** Cabeçalho do grupo na paleta. Sem descrição no catálogo, fica nulo. */
export type GrupoPaleta = PlacaGrupoPaleta & {
  grupoDescricao: string | null;
};

/** Produto do container já em viagem, para a compatibilidade na volta. */
export type IbcParaCompatibilidade = {
  id: string;
  identificador: string;
  universal: boolean;
  grupoCodigo: string | null;
};

export type AlocacaoIbcRecord = {
  id: string;
  ibcId: string;
  cargaId: string;
  numPed: string | null;
  alocadoPorId: string;
  alocadoEm: Date;
  expedicaoIbcId: string | null;
  identificador: string;
};

export type ExpedicaoIbcRecord = {
  id: string;
  cargaId: string;
  fechadoPorId: string;
  fechadoEm: Date;
};

export type CargaExpedicaoRef = {
  id: string;
  codCar: number;
  destino: string;
  situacao: string;
  previsaoSaida: Date;
};

/** Foto de pedidos IBC: um registro por Pedido com sinal 251001, gravado no Fechar Carga. */
export type CargaPedidoIbcSnapshot = {
  numPed: string;
  codCli: string | null;
  cliente: string;
  quantidadeEsperadaTotal: number;
  quantidadeEsperadaVenda: number;
  quantidadeEsperadaEmprestimo: number;
  ibcInvalido: boolean;
  /** Ordem de entrega na Carga (Sapiens `usu_poscar`); null quando o Sapiens não tem posição (nulo ou 0) e em fotos gravadas antes da coluna existir. */
  posCar: number | null;
  /** Grupos de produto do pedido, sem a linha de embalagem 251001. */
  gruposCodigo: string[];
};

/** Carga FECHADA com foto de pedidos IBC e sem ExpedicaoIbc, com alocações já carregadas. */
export type CargaExpedicaoPendente = CargaExpedicaoRef & {
  pedidosIbc: CargaPedidoIbcSnapshot[];
  alocacoes: AlocacaoIbcRecord[];
  /** JSON de `CargasFechadas.pedidos`, para o nome do vendedor no card. */
  pedidosFechados: unknown;
};

export type CreateAlocacaoIbcData = {
  ibcId: string;
  cargaId: string;
  numPed: string | null;
  alocadoPorId: string;
};

export type FecharExpedicaoIbcData = {
  cargaId: string;
  fechadoPorId: string;
  alocacaoIds: string[];
  ibcIds: string[];
};

export type AlocacaoIbcEmViagemRecord = AlocacaoIbcRecord & {
  custodia: IbcCustodiaValue;
};

/** Carga com ExpedicaoIbc e ao menos um IBC ainda em EM_VIAGEM. */
export type CargaEmViagem = CargaExpedicaoRef & {
  pedidosIbc: CargaPedidoIbcSnapshot[];
  alocacoes: AlocacaoIbcEmViagemRecord[];
  expedicao: ExpedicaoIbcRecord;
  pedidosFechados: unknown;
};

/** Viagem fechada com ao menos um IBC ainda na fila de entrada no pátio. */
export type CargaAguardandoEntrada = CargaExpedicaoRef & {
  pedidosIbc: CargaPedidoIbcSnapshot[];
  viagemFechadaEm: Date;
  ibcIdsPendentes: string[];
  pedidosFechados: unknown;
};
