/** Faixa do prazo, em dias UTC inteiros desde que o container ficou. */
export type FaixaPrazo = "NO_PRAZO" | "ATENCAO" | "PRAZO_VENCIDO";

/** Quem a permissão deixou ler. A montagem não relê o papel. */
export type EscopoLeituraAberturas =
  | { tipo: "todas" }
  | { tipo: "codRep"; codRep: number }
  | { tipo: "nenhum" };

export type CustodiaLinhaAbertura = "PATIO" | "EM_VIAGEM" | "ENTRADA" | "CLIENTE";

export type MotivoBaixaLinhaAbertura = "VENDA" | "TROCA";

/**
 * Projeção lida do pool. Ainda pode sair do painel: a montagem é quem
 * decide se a linha é uma Abertura.
 */
export type LinhaAbertura = {
  identificador: string;
  cliente: string | null;
  codCli: string | null;
  codRep: number | null;
  ficouEm: Date | null;
  custodia: CustodiaLinhaAbertura;
  motivoBaixa: MotivoBaixaLinhaAbertura | null;
  baixadoEm: Date | null;
  convertedToContainerId: string | null;
  alocacaoEncerradaEm: Date | null;
};

export type AberturaPainelLinha = {
  identificador: string;
  ficouEm: string;
  diasNoCliente: number;
  faixa: FaixaPrazo;
  codRep: number | null;
};

export type AberturaPainelCliente = {
  codCli: string | null;
  cliente: string | null;
  quantidade: number;
  piorFaixa: FaixaPrazo;
  ibcs: AberturaPainelLinha[];
};

/** Documento já escopado ao leitor. Não grava saldo. */
export type AberturaPainel = {
  cards: {
    total: number;
    noPrazo: number;
    atencao: number;
    prazoVencido: number;
  };
  clientes: AberturaPainelCliente[];
};
