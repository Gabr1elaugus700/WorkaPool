import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Prisma, Role } from "@prisma/client";
import { AppError } from "../../../../../src/utils/AppError";
import { IbcNoCiclo } from "../../../../../src/features/ibc/services/planejarFechamentoViagem";
import {
  ApontarAberturaChegaramAMaisUseCase,
  ApontarAberturaComando,
  ResultadoApontarAbertura,
} from "../../../../../src/features/ibc/useCases/ApontarAberturaChegaramAMais.use-case";
import { NovoLancamentoSaldoIbc } from "../../../../../src/features/ibc/types/saldoIbc.types";

const NOW = new Date("2026-12-09T12:00:00.000Z");

type Card = {
  id: string;
  resolucao: "ABERTURA" | "VENDA" | "CADASTRO_NOVO" | null;
  ibcId: string | null;
  entradaPatioId: string | null;
};

function abertura(overrides: Partial<IbcNoCiclo> = {}): IbcNoCiclo {
  return {
    id: "ibc-10",
    identificador: "HM10",
    custodia: "CLIENTE",
    motivoBaixa: null,
    alocacaoAbertaId: "aloc-10",
    dividaAberta: {
      expedicaoIbcId: "exp-antiga",
      codRep: 7,
      codCli: "CLI-42",
      cliente: "Química Norte",
      numPed: "9001",
      identificador: "HM10",
      codCar: 210,
    },
    codRepSaida: 7,
    codCliSaida: "CLI-42",
    clienteSaida: "Química Norte",
    numPedSaida: "9001",
    ...overrides,
  };
}

function mundo(ibcs: IbcNoCiclo[], cards: Card[] = [{ id: "card-1", resolucao: null, ibcId: null, entradaPatioId: null }]) {
  const porIbc = new Map(ibcs.map((ibc) => [ibc.id, ibc]));
  const porCard = new Map(cards.map((card) => [card.id, { ...card }]));
  const creditos: NovoLancamentoSaldoIbc[] = [];
  const entradas: Array<{ ibcId: string; origem: string }> = [];
  const alocacoesEncerradas: string[] = [];
  let apontou = 0;

  const useCase = new ApontarAberturaChegaramAMaisUseCase(
    {
      async findCard(cardId: string) {
        const card = porCard.get(cardId);
        if (!card) return null;
        return { id: card.id, resolucao: card.resolucao, ibcId: card.ibcId };
      },
      async findIbc(ibcId: string) {
        return porIbc.get(ibcId) ?? null;
      },
      async apontar(cmd: ApontarAberturaComando, abrir: (tx: Prisma.TransactionClient) => Promise<{ id: string }>) {
        apontou += 1;
        const card = porCard.get(cmd.cardId);
        if (!card) return "ausente";
        if (card.resolucao != null) return "resolvido";
        const ocupado = [...porCard.values()].some((outro) => outro.ibcId === cmd.ibcId);
        if (ocupado) return "ocupado";
        const entrada = await abrir({} as Prisma.TransactionClient);
        card.resolucao = "ABERTURA";
        card.ibcId = cmd.ibcId;
        card.entradaPatioId = entrada.id;
        if (cmd.alocacaoId) alocacoesEncerradas.push(cmd.alocacaoId);
        if (cmd.credito) creditos.push(cmd.credito);
        return { entradaPatioId: entrada.id };
      },
    },
    {
      async execute(input) {
        entradas.push({ ibcId: input.ibcId, origem: input.origem });
        return {
          id: "entrada-nova",
          ibcId: input.ibcId,
          identificador: porIbc.get(input.ibcId)?.identificador ?? "",
          origem: input.origem,
          status: "PENDENTE",
          abertoEm: NOW,
          custodia: "ENTRADA",
          aptidao: "INAPTO",
          motivoInaptidao: "AGUARDANDO_INSPECAO",
        };
      },
    },
    () => NOW,
  );

  return { useCase, porCard, creditos, entradas, alocacoesEncerradas, apontou: () => apontou };
}

function apontar(
  useCase: ApontarAberturaChegaramAMaisUseCase,
  overrides: Partial<{ cardId: string; ibcId: string; actorRole: Role }> = {},
) {
  return useCase.execute({
    cardId: "card-1",
    ibcId: "ibc-10",
    actorRole: Role.ALMOX,
    actorId: "user-1",
    ...overrides,
  });
}

describe("ApontarAberturaChegaramAMaisUseCase", () => {
  it("fecha a dívida daquele container no cliente da custódia e abre a entrada dele", async () => {
    const cenario = mundo([abertura()]);

    const resultado: ResultadoApontarAbertura = await apontar(cenario.useCase);

    assert.deepEqual(resultado, {
      cardId: "card-1",
      ibcId: "ibc-10",
      identificador: "HM10",
      entradaPatioId: "entrada-nova",
      origem: "CHEGARAM_A_MAIS",
      resolucao: "ABERTURA",
    });
    assert.deepEqual(cenario.entradas, [{ ibcId: "ibc-10", origem: "CHEGARAM_A_MAIS" }]);
    assert.deepEqual(cenario.alocacoesEncerradas, ["aloc-10"]);
    assert.deepEqual(cenario.creditos, [{
      tipo: "CREDITO_RETORNO",
      quantidade: -1,
      codRep: 7,
      codCli: "CLI-42",
      cliente: "Química Norte",
      numPed: "9001",
      ibcId: "ibc-10",
      identificador: "HM10",
      expedicaoIbcId: "exp-antiga",
      codCar: 210,
      motivo: null,
      actorId: "user-1",
    }]);
    assert.equal(cenario.porCard.get("card-1")?.resolucao, "ABERTURA");
    assert.equal(cenario.porCard.get("card-1")?.ibcId, "ibc-10");
    assert.equal(cenario.porCard.get("card-1")?.entradaPatioId, "entrada-nova");
  });

  it("não fecha a dívida de outro cliente nem de outro container do mesmo cliente", async () => {
    const cenario = mundo([
      abertura(),
      abertura({
        id: "ibc-11",
        identificador: "HM11",
        alocacaoAbertaId: "aloc-11",
        dividaAberta: {
          expedicaoIbcId: "exp-irma",
          codRep: 7,
          codCli: "CLI-42",
          cliente: "Química Norte",
          numPed: "9002",
          identificador: "HM11",
          codCar: 211,
        },
      }),
      abertura({
        id: "ibc-12",
        identificador: "HM12",
        alocacaoAbertaId: "aloc-12",
        codCliSaida: "CLI-99",
        clienteSaida: "Química Sul",
        dividaAberta: {
          expedicaoIbcId: "exp-sul",
          codRep: 3,
          codCli: "CLI-99",
          cliente: "Química Sul",
          numPed: "700",
          identificador: "HM12",
          codCar: 80,
        },
      }),
    ]);

    await apontar(cenario.useCase);

    assert.deepEqual(cenario.creditos.map((credito) => credito.ibcId), ["ibc-10"]);
    assert.deepEqual(cenario.creditos.map((credito) => credito.codCli), ["CLI-42"]);
    assert.deepEqual(cenario.creditos.map((credito) => credito.numPed), ["9001"]);
    assert.deepEqual(cenario.alocacoesEncerradas, ["aloc-10"]);
    assert.deepEqual(cenario.entradas.map((entrada) => entrada.ibcId), ["ibc-10"]);
  });

  it("recusa o segundo card enquanto o primeiro ainda aponta o container", async () => {
    const cenario = mundo(
      [abertura()],
      [
        { id: "card-1", resolucao: null, ibcId: null, entradaPatioId: null },
        { id: "card-2", resolucao: "ABERTURA", ibcId: "ibc-10", entradaPatioId: "entrada-primeira" },
      ],
    );

    await assert.rejects(
      () => apontar(cenario.useCase),
      (error: unknown) => error instanceof AppError
        && error.code === "IBC_CHEGARAM_A_MAIS_IBC_OCUPADO"
        && error.statusCode === 409,
    );
    assert.deepEqual(cenario.creditos, []);
    assert.deepEqual(cenario.entradas, []);
    assert.equal(cenario.porCard.get("card-1")?.resolucao, null);
    assert.equal(cenario.porCard.get("card-2")?.entradaPatioId, "entrada-primeira");
  });

  it("não move a custódia, não grava crédito e não abre entrada sem a dívida daquele cliente", async () => {
    const outroCliente = mundo([abertura({
      codCliSaida: "CLI-42",
      clienteSaida: "Química Norte",
      dividaAberta: {
        expedicaoIbcId: "exp-sul",
        codRep: 3,
        codCli: "CLI-99",
        cliente: "Química Sul",
        numPed: "700",
        identificador: "HM10",
        codCar: 80,
      },
    })]);
    await assert.rejects(
      () => apontar(outroCliente.useCase),
      (error: unknown) => error instanceof AppError
        && error.code === "IBC_CHEGARAM_A_MAIS_DIVIDA_DIVERGENTE"
        && error.statusCode === 422,
    );
    assert.equal(outroCliente.apontou(), 0);
    assert.deepEqual(outroCliente.creditos, []);
    assert.deepEqual(outroCliente.entradas, []);
    assert.deepEqual(outroCliente.alocacoesEncerradas, []);
    assert.equal(outroCliente.porCard.get("card-1")?.resolucao, null);
    assert.equal(outroCliente.porCard.get("card-1")?.ibcId, null);

    const semDivida = mundo([abertura({ dividaAberta: null })]);
    await assert.rejects(
      () => apontar(semDivida.useCase),
      (error: unknown) => error instanceof AppError
        && error.code === "IBC_CHEGARAM_A_MAIS_DIVIDA_DIVERGENTE"
        && error.statusCode === 422,
    );
    assert.equal(semDivida.apontou(), 0);
    assert.deepEqual(semDivida.creditos, []);
    assert.deepEqual(semDivida.entradas, []);
    assert.deepEqual(semDivida.alocacoesEncerradas, []);
    assert.equal(semDivida.porCard.get("card-1")?.ibcId, null);
  });

  it("não cadastra container novo quando o apontado não é uma abertura", async () => {
    const venda = mundo([abertura({ motivoBaixa: "VENDA", alocacaoAbertaId: null, dividaAberta: null })]);
    await assert.rejects(
      () => apontar(venda.useCase),
      (error: unknown) => error instanceof AppError && error.code === "IBC_CHEGARAM_A_MAIS_INVALIDO" && error.statusCode === 422,
    );
    assert.equal(venda.apontou(), 0);
    assert.deepEqual(venda.entradas, []);

    const ausente = mundo([]);
    await assert.rejects(
      () => apontar(ausente.useCase),
      (error: unknown) => error instanceof AppError && error.code === "IBC_CHEGARAM_A_MAIS_INVALIDO",
    );
    assert.equal(ausente.apontou(), 0);
    assert.equal(ausente.porCard.get("card-1")?.ibcId, null);
  });
});
