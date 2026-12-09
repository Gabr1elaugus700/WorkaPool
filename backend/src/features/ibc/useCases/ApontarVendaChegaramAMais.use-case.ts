import type { Prisma, Role } from "@prisma/client";
import { AppError } from "../../../utils/AppError";
import { assertCanFecharViagemIbc } from "../permissions/assertCanFecharViagemIbc";
import type { ResolucaoCardChegaramAMais } from "../types/resolucaoChegaramAMais";
import type { NovoLancamentoSaldoIbc } from "../types/saldoIbc.types";
import type { AbrirEntradaPatioUseCase } from "./AbrirEntradaPatio.use-case";

export type CardChegaramAMaisParaApontar = {
  id: string;
  expedicaoIbcId: string;
  codCar: number;
  resolucao: ResolucaoCardChegaramAMais | null;
  ibcId?: string | null;
  entradaPatioIbcId?: string | null;
};

export type IbcParaApontarVenda = {
  id: string;
  identificador: string;
  baixadoEm: Date | null;
  custodia: "PATIO" | "EM_VIAGEM" | "ENTRADA" | "CLIENTE";
  motivoBaixa: "VENDA" | "TROCA" | null;
  alocacaoAbertaId: string | null;
  codRepSaida: number | null;
  codCliSaida: string | null;
  clienteSaida: string | null;
  numPedSaida: string | null;
  ocupadoPorOutroCard: boolean;
};

export type ApontarVendaComando = {
  cardId: string;
  ibcId: string;
  alocacaoAbertaId: string | null;
  now: Date;
  limparMotivoBaixa: true;
  credito: NovoLancamentoSaldoIbc;
};

export type ResultadoClaimVenda =
  | { entradaPatioIbcId: string }
  | "ausente"
  | "resolvido"
  | "ocupado"
  | "origem_invalida";

export interface ApontarVendaChegaramAMaisPort {
  findCard(cardId: string): Promise<CardChegaramAMaisParaApontar | null>;
  findIbcPorIdentificador(identificador: string): Promise<IbcParaApontarVenda | null>;
  apontarVenda(
    cmd: ApontarVendaComando,
    abrirEntrada: (tx: Prisma.TransactionClient) => Promise<{ id: string }>,
  ): Promise<ResultadoClaimVenda>;
}

export type VendaApontadaNoCard = {
  cardId: string;
  ibcId: string;
  identificador: string;
  entradaPatioId: string;
  origem: "CHEGARAM_A_MAIS";
  codRep: number | null;
};

export type ApontarVendaChegaramAMaisInput = {
  cardId: string;
  identificador: string;
  actorRole: Role;
  actorId: string;
};

function falha(statusCode: number, code: string, message: string, details?: unknown): never {
  throw new AppError({ statusCode, code, message, details });
}

/** Aponta uma Venda antiga no card anônimo: crédito do representante da saída e entrada para inspeção. */
export class ApontarVendaChegaramAMaisUseCase {
  constructor(
    private readonly port: ApontarVendaChegaramAMaisPort,
    private readonly abrirEntrada: Pick<AbrirEntradaPatioUseCase, "execute">,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute(input: ApontarVendaChegaramAMaisInput): Promise<VendaApontadaNoCard> {
    assertCanFecharViagemIbc(input.actorRole);
    const card = await this.port.findCard(input.cardId);
    if (!card) {
      falha(404, "IBC_CHEGARAM_A_MAIS_NAO_ENCONTRADO", "Card de Chegaram a mais não encontrado", {
        cardId: input.cardId,
      });
    }
    if (card.resolucao != null) {
      falha(409, "IBC_CHEGARAM_A_MAIS_JA_RESOLVIDO", "Este card já tem origem", { cardId: card.id });
    }
    const identificador = input.identificador.trim();
    const ibc = identificador.length === 0 ? null : await this.port.findIbcPorIdentificador(identificador);
    if (!ibc || ibc.baixadoEm != null || ibc.motivoBaixa !== "VENDA") {
      const abertura = ibc != null
        && ibc.baixadoEm == null
        && ibc.custodia === "CLIENTE"
        && ibc.motivoBaixa == null;
      falha(
        422,
        "IBC_CHEGARAM_A_MAIS_ORIGEM_INVALIDA",
        abertura
          ? "Este caminho só aponta uma Venda e não abate a Abertura"
          : "Este identificador não é uma abertura nem uma venda",
        { identificador },
      );
    }
    if (ibc.ocupadoPorOutroCard) {
      falha(409, "IBC_CHEGARAM_A_MAIS_IBC_OCUPADO", "Este container já está em outro card de Chegaram a mais", {
        ibcId: ibc.id,
        identificador: ibc.identificador,
      });
    }
    const agora = this.now();
    const credito: NovoLancamentoSaldoIbc = {
      tipo: "CREDITO_CONTAINER",
      quantidade: 1,
      codRep: ibc.codRepSaida,
      codCli: ibc.codCliSaida,
      cliente: ibc.clienteSaida,
      numPed: ibc.numPedSaida,
      ibcId: ibc.id,
      identificador: ibc.identificador,
      expedicaoIbcId: card.expedicaoIbcId,
      codCar: card.codCar,
      motivo: "Crédito de container",
      actorId: input.actorId,
    };
    const gravado = await this.port.apontarVenda(
      {
        cardId: card.id,
        ibcId: ibc.id,
        alocacaoAbertaId: ibc.alocacaoAbertaId,
        now: agora,
        limparMotivoBaixa: true,
        credito,
      },
      (tx) => this.abrirEntrada.execute({
        actorRole: input.actorRole,
        actorId: input.actorId,
        ibcId: ibc.id,
        origem: "CHEGARAM_A_MAIS",
        aceitarCustodiaCliente: true,
      }, tx),
    );
    if (gravado === "ausente") {
      falha(404, "IBC_CHEGARAM_A_MAIS_NAO_ENCONTRADO", "Card de Chegaram a mais não encontrado", {
        cardId: input.cardId,
      });
    }
    if (gravado === "resolvido") {
      falha(409, "IBC_CHEGARAM_A_MAIS_JA_RESOLVIDO", "Este card já tem origem", { cardId: card.id });
    }
    if (gravado === "ocupado") {
      falha(409, "IBC_CHEGARAM_A_MAIS_IBC_OCUPADO", "Este container já está em outro card de Chegaram a mais", {
        ibcId: ibc.id,
        identificador: ibc.identificador,
      });
    }
    if (gravado === "origem_invalida") {
      falha(422, "IBC_CHEGARAM_A_MAIS_ORIGEM_INVALIDA", "Este identificador não é uma abertura nem uma venda", {
        identificador: ibc.identificador,
      });
    }
    return {
      cardId: card.id,
      ibcId: ibc.id,
      identificador: ibc.identificador,
      entradaPatioId: gravado.entradaPatioIbcId,
      origem: "CHEGARAM_A_MAIS",
      codRep: ibc.codRepSaida,
    };
  }
}
