import { Prisma, Role } from "@prisma/client";
import { AppError } from "../../../utils/AppError";
import { assertCanFecharViagemIbc } from "../permissions/assertCanFecharViagemIbc";
import { ehAbertura } from "../services/ehAbertura";
import {
  DividaAbertaNoCiclo,
  IbcNoCiclo,
} from "../services/planejarFechamentoViagem";
import { ResolucaoCardChegaramAMais } from "../types/resolucaoChegaramAMais";
import { NovoLancamentoSaldoIbc } from "../types/saldoIbc.types";

export type CardChegaramAMaisAberto = {
  id: string;
  resolucao: ResolucaoCardChegaramAMais | null;
  ibcId: string | null;
};

export type ApontarAberturaComando = {
  cardId: string;
  ibcId: string;
  alocacaoId: string | null;
  now: Date;
  credito: NovoLancamentoSaldoIbc | null;
};

export type ResultadoClaimAbertura =
  | { entradaPatioId: string }
  | "ausente"
  | "resolvido"
  | "ocupado";

export type ApontarAberturaChegaramAMaisPort = {
  findCard(cardId: string): Promise<CardChegaramAMaisAberto | null>;
  findIbc(ibcId: string): Promise<IbcNoCiclo | null>;
  apontar(
    cmd: ApontarAberturaComando,
    abrir: (tx: Prisma.TransactionClient) => Promise<{ id: string }>,
  ): Promise<ResultadoClaimAbertura>;
};

export type AbrirEntradaDaAbertura = {
  execute(
    input: {
      actorRole: Role;
      actorId: string;
      ibcId: string;
      origem: "CHEGARAM_A_MAIS";
      aceitarCustodiaCliente?: boolean;
    },
    db?: Prisma.TransactionClient,
  ): Promise<{ id: string }>;
};

export type ResultadoApontarAbertura = {
  cardId: string;
  ibcId: string;
  identificador: string;
  entradaPatioId: string;
  origem: "CHEGARAM_A_MAIS";
  resolucao: "ABERTURA";
};

function falha(statusCode: number, code: string, message: string, details?: unknown): never {
  throw new AppError({ statusCode, code, message, details });
}

function creditoDaAbertura(divida: DividaAbertaNoCiclo, ibcId: string, actorId: string): NovoLancamentoSaldoIbc {
  return {
    tipo: "CREDITO_RETORNO",
    quantidade: -1,
    codRep: divida.codRep,
    codCli: divida.codCli,
    cliente: divida.cliente,
    numPed: divida.numPed,
    ibcId,
    identificador: divida.identificador,
    expedicaoIbcId: divida.expedicaoIbcId,
    codCar: divida.codCar,
    motivo: null,
    actorId,
  };
}

function dividaDoClienteDaCustodia(ibc: IbcNoCiclo): DividaAbertaNoCiclo | null {
  const codCli = ibc.codCliSaida;
  if (!ibc.dividaAberta || codCli == null || ibc.dividaAberta.codCli !== codCli) return null;
  return ibc.dividaAberta;
}

export class ApontarAberturaChegaramAMaisUseCase {
  constructor(
    private readonly cards: ApontarAberturaChegaramAMaisPort,
    private readonly abrirEntrada: AbrirEntradaDaAbertura,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute(input: {
    cardId: string;
    ibcId: string;
    actorRole: Role;
    actorId: string;
  }): Promise<ResultadoApontarAbertura> {
    assertCanFecharViagemIbc(input.actorRole);
    const card = await this.cards.findCard(input.cardId);
    if (!card) {
      falha(404, "IBC_CHEGARAM_A_MAIS_NAO_ENCONTRADO", "Card de Chegaram a mais não encontrado", { cardId: input.cardId });
    }
    if (card.resolucao != null) {
      falha(409, "IBC_CHEGARAM_A_MAIS_JA_RESOLVIDO", "Este card de Chegaram a mais já foi resolvido", { cardId: card.id });
    }
    const ibc = await this.cards.findIbc(input.ibcId);
    if (!ibc || !ehAbertura(ibc)) {
      falha(422, "IBC_CHEGARAM_A_MAIS_INVALIDO", "Aponte o container que está em abertura no cliente", { ibcId: input.ibcId });
    }
    const divida = dividaDoClienteDaCustodia(ibc);
    if (!divida) {
      falha(
        422,
        "IBC_CHEGARAM_A_MAIS_DIVIDA_DIVERGENTE",
        "A abertura só fecha a dívida deste container no cliente que o tem",
        { ibcId: ibc.id, codCli: ibc.codCliSaida },
      );
    }
    const claim = await this.cards.apontar(
      {
        cardId: card.id,
        ibcId: ibc.id,
        alocacaoId: ibc.alocacaoAbertaId,
        now: this.now(),
        credito: creditoDaAbertura(divida, ibc.id, input.actorId),
      },
      async (tx) => this.abrirEntrada.execute({
        actorRole: input.actorRole,
        actorId: input.actorId,
        ibcId: ibc.id,
        origem: "CHEGARAM_A_MAIS",
        aceitarCustodiaCliente: true,
      }, tx),
    );
    if (claim === "ausente") {
      falha(404, "IBC_CHEGARAM_A_MAIS_NAO_ENCONTRADO", "Card de Chegaram a mais não encontrado", { cardId: input.cardId });
    }
    if (claim === "resolvido") {
      falha(409, "IBC_CHEGARAM_A_MAIS_JA_RESOLVIDO", "Este card de Chegaram a mais já foi resolvido", { cardId: card.id });
    }
    if (claim === "ocupado") {
      falha(409, "IBC_CHEGARAM_A_MAIS_IBC_OCUPADO", "Este container já está apontado em outro card de Chegaram a mais", {
        ibcId: ibc.id,
      });
    }
    return {
      cardId: card.id,
      ibcId: ibc.id,
      identificador: ibc.identificador,
      entradaPatioId: claim.entradaPatioId,
      origem: "CHEGARAM_A_MAIS",
      resolucao: "ABERTURA",
    };
  }
}
