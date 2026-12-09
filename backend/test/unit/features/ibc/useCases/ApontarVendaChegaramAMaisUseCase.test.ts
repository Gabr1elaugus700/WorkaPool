import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Prisma, Role } from "@prisma/client";
import { AppError } from "../../../../../src/utils/AppError";
import { AbrirEntradaPatioUseCase } from "../../../../../src/features/ibc/useCases/AbrirEntradaPatio.use-case";
import { ApontarVendaChegaramAMaisUseCase } from "../../../../../src/features/ibc/useCases/ApontarVendaChegaramAMais.use-case";
import type {
  ApontarVendaChegaramAMaisPort,
  CardChegaramAMaisParaApontar,
  IbcParaApontarVenda,
} from "../../../../../src/features/ibc/useCases/ApontarVendaChegaramAMais.use-case";
import type { IIbcEntradaPatioRepository } from "../../../../../src/features/ibc/repositories/IIbcEntradaPatioRepository";
import type { IbcParaAbrirEntrada } from "../../../../../src/features/ibc/types/IbcEntradaPatio.types";
import type { NovoLancamentoSaldoIbc } from "../../../../../src/features/ibc/types/saldoIbc.types";

const NOW = new Date("2026-12-09T15:00:00.000Z");

const vendaParaAbrir: IbcParaAbrirEntrada = {
  id: "ibc-venda",
  identificador: "HM-VENDA",
  baixadoEm: null,
  custodia: "CLIENTE",
  aptidao: "APTO",
  motivoInaptidao: null,
  dataLimite: new Date("2030-01-01T00:00:00.000Z"),
  tipoCadastro: "NOVO",
  aquisicao: "COMPRA",
};

function venda(overrides: Partial<IbcParaApontarVenda> = {}): IbcParaApontarVenda {
  return {
    id: "ibc-venda",
    identificador: "HM-VENDA",
    baixadoEm: null,
    custodia: "CLIENTE",
    motivoBaixa: "VENDA",
    alocacaoAbertaId: "aloc-venda",
    codRepSaida: 4,
    codCliSaida: "C9",
    clienteSaida: "Cliente Nove",
    numPedSaida: "900",
    ocupadoPorOutroCard: false,
    ...overrides,
  };
}

type Memoria = {
  card: CardChegaramAMaisParaApontar | null;
  ibc: IbcParaApontarVenda | null;
  saldos: NovoLancamentoSaldoIbc[];
  motivoBaixa: "VENDA" | "TROCA" | null;
  encerradaEm: Date | null;
  ibcIds: string[];
};

function memoria(ibc: IbcParaApontarVenda | null = venda()): Memoria {
  return {
    card: {
      id: "card-1",
      expedicaoIbcId: "exp-chegada",
      codCar: 384,
      resolucao: null,
    },
    ibc,
    saldos: [],
    motivoBaixa: ibc?.motivoBaixa ?? null,
    encerradaEm: null,
    ibcIds: ibc ? [ibc.id] : [],
  };
}

function montar(estado: Memoria) {
  const port: ApontarVendaChegaramAMaisPort = {
    async findCard(cardId) {
      if (!estado.card || estado.card.id !== cardId) return null;
      return estado.card;
    },
    async findIbcPorIdentificador(identificador) {
      const ibc = estado.ibc;
      if (!ibc) return null;
      if (ibc.identificador.toLowerCase() !== identificador.trim().toLowerCase()) return null;
      return ibc;
    },
    async apontarVenda(cmd, abrirEntrada) {
      const entrada = await abrirEntrada({} as Prisma.TransactionClient);
      estado.saldos.push(cmd.credito);
      if (estado.card && estado.card.id === cmd.cardId) {
        estado.card = {
          ...estado.card,
          resolucao: "VENDA",
          ibcId: cmd.ibcId,
          entradaPatioIbcId: entrada.id,
        };
      }
      if (cmd.limparMotivoBaixa) estado.motivoBaixa = null;
      if (cmd.alocacaoAbertaId) estado.encerradaEm = cmd.now;
      return { entradaPatioIbcId: entrada.id };
    },
  };
  const entradas = {
    async abrir(_ibcId, decidir) {
      const data = decidir(vendaParaAbrir, false);
      return {
        id: "entrada-venda",
        ibcId: vendaParaAbrir.id,
        identificador: vendaParaAbrir.identificador,
        origem: data.origem,
        status: "PENDENTE" as const,
        abertoEm: data.abertoEm,
        custodia: "ENTRADA" as const,
        aptidao: "INAPTO" as const,
        motivoInaptidao: data.motivoInaptidao,
      };
    },
    async listPendentes() {
      return [];
    },
    async concluir() {
      throw new Error("concluir não entra no apontamento");
    },
  } as IIbcEntradaPatioRepository;
  const useCase = new ApontarVendaChegaramAMaisUseCase(
    port,
    new AbrirEntradaPatioUseCase(entradas, () => NOW),
    () => NOW,
  );
  return { useCase, estado };
}

describe("ApontarVendaChegaramAMaisUseCase", () => {
  it("nomeia crédito de container do representante da venda e manda o IBC para inspeção", async () => {
    const { useCase, estado } = montar(memoria());

    const apontada = await useCase.execute({
      cardId: "card-1",
      identificador: "hm-venda",
      actorRole: Role.ALMOX,
      actorId: "almox-1",
    });

    assert.equal(apontada.cardId, "card-1");
    assert.equal(apontada.ibcId, "ibc-venda");
    assert.equal(apontada.identificador, "HM-VENDA");
    assert.equal(apontada.entradaPatioId, "entrada-venda");
    assert.equal(apontada.origem, "CHEGARAM_A_MAIS");
    assert.equal(estado.card?.resolucao, "VENDA");
    assert.equal(estado.card?.ibcId, "ibc-venda");
    assert.equal(estado.card?.entradaPatioIbcId, "entrada-venda");
    assert.equal(estado.motivoBaixa, null);
    assert.equal(estado.encerradaEm?.toISOString(), NOW.toISOString());
    assert.deepEqual(estado.ibcIds, ["ibc-venda"]);
    assert.equal(estado.saldos.length, 1);
    assert.equal(estado.saldos[0]?.tipo, "CREDITO_CONTAINER");
    assert.equal(estado.saldos[0]?.quantidade, 1);
    assert.equal(estado.saldos[0]?.codRep, 4);
    assert.equal(estado.saldos[0]?.codCli, "C9");
    assert.equal(estado.saldos[0]?.cliente, "Cliente Nove");
    assert.equal(estado.saldos[0]?.numPed, "900");
    assert.equal(estado.saldos[0]?.ibcId, "ibc-venda");
    assert.equal(estado.saldos[0]?.identificador, "HM-VENDA");
    assert.equal(estado.saldos[0]?.expedicaoIbcId, "exp-chegada");
    assert.equal(estado.saldos[0]?.codCar, 384);
    assert.equal(estado.saldos[0]?.motivo, "Crédito de container");
    assert.equal(estado.saldos[0]?.actorId, "almox-1");
    assert.equal(estado.saldos.some((item) => item.tipo === "CREDITO_RETORNO"), false);
  });

  it("recusa identificador que não é abertura nem venda e não grava crédito", async () => {
    const { useCase, estado } = montar(memoria(venda({
      id: "ibc-patio",
      identificador: "HM-PATIO",
      custodia: "PATIO",
      motivoBaixa: null,
      alocacaoAbertaId: null,
      codRepSaida: null,
      codCliSaida: null,
      clienteSaida: null,
      numPedSaida: null,
    })));

    await assert.rejects(
      () => useCase.execute({
        cardId: "card-1",
        identificador: "HM-PATIO",
        actorRole: Role.ADMIN,
        actorId: "almox-1",
      }),
      recusa("IBC_CHEGARAM_A_MAIS_ORIGEM_INVALIDA", 422, "Este identificador não é uma abertura nem uma venda"),
    );
    assert.equal(estado.saldos.length, 0);
    assert.equal(estado.card?.resolucao, null);
    assert.equal(estado.encerradaEm, null);
  });

  it("não abate a abertura apontada neste caminho", async () => {
    const { useCase, estado } = montar(memoria(venda({
      id: "ibc-aberta",
      identificador: "HM-ABERTA",
      motivoBaixa: null,
      alocacaoAbertaId: "aloc-aberta",
      codRepSaida: 4,
    })));

    await assert.rejects(
      () => useCase.execute({
        cardId: "card-1",
        identificador: "HM-ABERTA",
        actorRole: Role.ALMOX,
        actorId: "almox-1",
      }),
      recusa("IBC_CHEGARAM_A_MAIS_ORIGEM_INVALIDA", 422, "Este caminho só aponta uma Venda e não abate a Abertura"),
    );
    assert.equal(estado.saldos.length, 0);
    assert.equal(estado.encerradaEm, null);
    assert.equal(estado.card?.resolucao, null);
    assert.deepEqual(estado.ibcIds, ["ibc-aberta"]);
  });

  it("traduz a recusa da gravação sem concluir o apontamento", async () => {
    const estado = memoria();
    const useCase = new ApontarVendaChegaramAMaisUseCase(
      {
        findCard: async () => estado.card,
        findIbcPorIdentificador: async () => estado.ibc,
        apontarVenda: async () => "ocupado",
      },
      new AbrirEntradaPatioUseCase({} as IIbcEntradaPatioRepository, () => NOW),
      () => NOW,
    );

    await assert.rejects(
      () => useCase.execute({
        cardId: "card-1",
        identificador: "HM-VENDA",
        actorRole: Role.ALMOX,
        actorId: "almox-1",
      }),
      recusa("IBC_CHEGARAM_A_MAIS_IBC_OCUPADO", 409),
    );
    assert.equal(estado.saldos.length, 0);
    assert.equal(estado.card?.resolucao, null);
    assert.equal(estado.motivoBaixa, "VENDA");
  });

  it("recusa o mesmo IBC já claimado por outro card", async () => {
    const { useCase, estado } = montar(memoria(venda({ ocupadoPorOutroCard: true })));

    await assert.rejects(
      () => useCase.execute({
        cardId: "card-1",
        identificador: "HM-VENDA",
        actorRole: Role.ALMOX,
        actorId: "almox-1",
      }),
      recusa("IBC_CHEGARAM_A_MAIS_IBC_OCUPADO", 409),
    );
    assert.equal(estado.saldos.length, 0);
    assert.equal(estado.card?.resolucao, null);
    assert.equal(estado.motivoBaixa, "VENDA");
  });
});

function recusa(code: string, statusCode: number, message?: string) {
  return (error: unknown) => {
    assert.ok(error instanceof AppError);
    assert.equal(error.code, code);
    assert.equal(error.statusCode, statusCode);
    if (message) assert.equal(error.message, message);
    return true;
  };
}
