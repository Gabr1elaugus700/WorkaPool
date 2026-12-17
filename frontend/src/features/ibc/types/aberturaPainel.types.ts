export type FaixaPrazo = "NO_PRAZO" | "ATENCAO" | "PRAZO_VENCIDO";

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

export type AberturaPainel = {
  cards: {
    total: number;
    noPrazo: number;
    atencao: number;
    prazoVencido: number;
  };
  clientes: AberturaPainelCliente[];
};
