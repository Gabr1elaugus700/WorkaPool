import { describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import { Role } from "@prisma/client";
import { StageTrocaPendente } from "../../../../../src/features/ibc/repositories/IbcConciliacaoRepository";
import { ListCargasAguardandoEntradaPatioUseCase } from "../../../../../src/features/ibc/useCases/ListCargasAguardandoEntradaPatio.use-case";
import { CargaAguardandoEntrada } from "../../../../../src/features/ibc/types/IbcExpedicao.types";
import { EntradaPatioFilaItem } from "../../../../../src/features/ibc/types/IbcEntradaPatio.types";

function carga(overrides: Partial<CargaAguardandoEntrada> = {}): CargaAguardandoEntrada {
  return {
    id: "carga-1",
    codCar: 384,
    destino: "Teste - Dezembro",
    situacao: "FECHADA",
    previsaoSaida: new Date("2026-12-05T00:00:00.000Z"),
    viagemFechadaEm: new Date("2026-12-01T18:40:00.000Z"),
    ibcIdsPendentes: ["ibc-1"],
    ...overrides,
  };
}

function entrada(ibcId: string, identificador: string): EntradaPatioFilaItem {
  return {
    id: `entrada-${ibcId}`,
    ibcId,
    identificador,
    origem: "RETORNO",
    abertoEm: new Date("2026-12-01T19:00:00.000Z"),
    motivoInaptidao: "AGUARDANDO_INSPECAO",
    checklists: [],
    escolha: "nenhuma",
    sugestaoChecklistModeloId: null,
    opcoesChecklist: [],
  };
}

describe("ListCargasAguardandoEntradaPatioUseCase", () => {
  it("devolve a carga com as entradas pendentes dos IBCs dela", async () => {
    const useCase = new ListCargasAguardandoEntradaPatioUseCase(
      { listCargasAguardandoEntrada: mock.fn(async () => [carga()]) },
      { listPendentes: mock.fn(async () => [entrada("ibc-1", "HMH00008"), entrada("ibc-9", "H009")]) },
    );

    const result = await useCase.execute(Role.ALMOX);
    assert.equal(result.cargas.length, 1);
    assert.equal(result.cargas[0]?.codCar, 384);
    assert.equal(result.cargas[0]?.quantidadeIbcs, 1);
    assert.equal(result.cargas[0]?.destino, "Teste - Dezembro");
    assert.deepEqual(
      result.cargas[0]?.entradas.map((item) => item.identificador),
      ["HMH00008"],
    );
    assert.equal("quantidadePedidos" in (result.cargas[0] ?? {}), false);
    assert.equal("clientes" in (result.cargas[0] ?? {}), false);
    assert.equal("linhas" in (result.cargas[0] ?? {}), false);
  });

  it("abre N cards anônimos na entrada desta carga e deixa a Troca futura no stage", async () => {
    const useCase = new ListCargasAguardandoEntradaPatioUseCase(
      { listCargasAguardandoEntrada: mock.fn(async () => [carga({ ibcIdsPendentes: [] })]) },
      { listPendentes: mock.fn(async () => []) },
      {
        listStagesSemCadastro: mock.fn(async () => [
          stage({ id: "stage-troca", origem: "TROCA", identificadorFicou: "HMH00001" }),
          stage({ id: "stage-antigo", codCli: null, cliente: null, numPed: null, origem: "CHEGARAM_A_MAIS" }),
        ]),
        listIbcsNoCliente: mock.fn(async () => []),
        listChegaramAMaisSemResolucao: mock.fn(async () => [
          cardChegaram("card-1", 0),
          cardChegaram("card-2", 1),
          cardChegaram("card-3", 2),
        ]),
      },
    );

    const result = await useCase.execute(Role.ALMOX);
    assert.equal(result.cargas.length, 1);
    assert.equal(result.cargas[0]?.codCar, 384);
    assert.deepEqual(
      result.cargas[0]?.chegaramAMais.map((item) => item.id),
      ["card-1", "card-2", "card-3"],
    );
    assert.deepEqual(result.cargas[0]?.stages.map((item) => item.id), ["stage-troca"]);
    assert.equal(result.cargas[0]?.stages[0]?.origem, "TROCA");
    assert.equal(result.cargas[0]?.quantidadeIbcs, 4);
    assert.equal(result.cargas[0]?.entradas.length, 0);
  });

  it("tira o card resolvido da lista anônima e mostra a entrada daquele IBC", async () => {
    const useCase = new ListCargasAguardandoEntradaPatioUseCase(
      { listCargasAguardandoEntrada: mock.fn(async () => []) },
      {
        listPendentes: mock.fn(async () => [{
          ...entrada("ibc-10", "HM10"),
          origem: "CHEGARAM_A_MAIS",
        }]),
      },
      {
        listStagesSemCadastro: mock.fn(async () => []),
        listIbcsNoCliente: mock.fn(async () => []),
        listChegaramAMaisSemResolucao: mock.fn(async () => [cardChegaram("card-2", 1)]),
        listChegaramAMaisComEntrada: mock.fn(async () => [{
          ...cardChegaram("card-1", 0),
          ibcId: "ibc-10",
        }]),
      },
    );

    const result = await useCase.execute(Role.ALMOX);
    assert.equal(result.cargas.length, 1);
    assert.deepEqual(result.cargas[0]?.chegaramAMais.map((item) => item.id), ["card-2"]);
    assert.deepEqual(
      result.cargas[0]?.entradas.map((item) => ({ identificador: item.identificador, origem: item.origem })),
      [{ identificador: "HM10", origem: "CHEGARAM_A_MAIS" }],
    );
    assert.equal(result.cargas[0]?.quantidadeIbcs, 2);
  });

  it("mostra a venda apontada como entrada do IBC e esconde o card resolvido", async () => {
    const useCase = new ListCargasAguardandoEntradaPatioUseCase(
      { listCargasAguardandoEntrada: mock.fn(async () => []) },
      {
        listPendentes: mock.fn(async () => [{
          ...entrada("ibc-venda", "HM-VENDA"),
          origem: "CHEGARAM_A_MAIS",
        }]),
      },
      {
        listStagesSemCadastro: mock.fn(async () => []),
        listIbcsNoCliente: mock.fn(async () => []),
        listChegaramAMaisSemResolucao: mock.fn(async () => []),
        listChegaramAMaisComEntrada: mock.fn(async () => [{
          ...cardChegaram("card-venda", 0),
          ibcId: "ibc-venda",
        }]),
      },
    );

    const result = await useCase.execute(Role.ALMOX);
    assert.equal(result.cargas.length, 1);
    assert.equal(result.cargas[0]?.codCar, 384);
    assert.deepEqual(result.cargas[0]?.chegaramAMais, []);
    assert.deepEqual(
      result.cargas[0]?.entradas.map((item) => ({ identificador: item.identificador, origem: item.origem })),
      [{ identificador: "HM-VENDA", origem: "CHEGARAM_A_MAIS" }],
    );
  });

  it("omite carga cuja entrada pendente não está mais na fila", async () => {
    const useCase = new ListCargasAguardandoEntradaPatioUseCase(
      { listCargasAguardandoEntrada: mock.fn(async () => [carga({ ibcIdsPendentes: ["ibc-ausente"] })]) },
      { listPendentes: mock.fn(async () => []) },
    );

    const result = await useCase.execute(Role.ADMIN);
    assert.deepEqual(result.cargas, []);
  });

  it("lê os IBCs uma vez pelos codCli dos stages e anexa as sugestões", async () => {
    const listIbcsNoCliente = mock.fn(async () => [
      {
        codCli: "C1",
        identificador: "HMH00008",
        grupoCodigo: "G1",
        homologado: true,
        corHex: "#112233",
        universal: false,
      },
    ]);
    const useCase = new ListCargasAguardandoEntradaPatioUseCase(
      { listCargasAguardandoEntrada: mock.fn(async () => []) },
      { listPendentes: mock.fn(async () => []) },
      {
        listStagesSemCadastro: mock.fn(async () => [
          stage({ codCli: "C1", cliente: "Cliente A" }),
          stage({ id: "stage-mais", codCli: null, cliente: null, numPed: null, origem: "CHEGARAM_A_MAIS" }),
        ]),
        listIbcsNoCliente,
        listChegaramAMaisSemResolucao: mock.fn(async () => []),
      },
    );

    const result = await useCase.execute(Role.ALMOX);
    assert.deepEqual(listIbcsNoCliente.mock.calls[0]?.arguments[0], ["C1"]);
    assert.equal(result.cargas[0]?.stages.length, 1);
    assert.equal(result.cargas[0]?.stages[0]?.origem, "TROCA");
    assert.equal(result.cargas[0]?.stages[0]?.sugestoes[0]?.identificador, "HMH00008");
    assert.deepEqual(result.cargas[0]?.chegaramAMais, []);
  });

  it("não consulta IBCs no cliente quando nenhum stage tem codCli", async () => {
    const listIbcsNoCliente = mock.fn(async () => []);
    const useCase = new ListCargasAguardandoEntradaPatioUseCase(
      { listCargasAguardandoEntrada: mock.fn(async () => []) },
      { listPendentes: mock.fn(async () => []) },
      {
        listStagesSemCadastro: mock.fn(async () => [stage({ codCli: null, numPed: null, origem: "TROCA" })]),
        listIbcsNoCliente,
        listChegaramAMaisSemResolucao: mock.fn(async () => []),
      },
    );

    const result = await useCase.execute(Role.ALMOX);
    assert.equal(listIbcsNoCliente.mock.calls.length, 0);
    assert.deepEqual(result.cargas[0]?.stages[0]?.sugestoes, []);
    assert.equal(result.cargas[0]?.stages[0]?.origem, "TROCA");
  });
});

function cardChegaram(id: string, ordem: number) {
  return {
    id,
    ordem,
    criadoEm: new Date("2026-12-01T19:10:00.000Z"),
    codCar: 384,
    destino: "Teste - Dezembro",
    situacao: "FECHADA",
    previsaoSaida: new Date("2026-12-05T00:00:00.000Z"),
    viagemFechadaEm: new Date("2026-12-01T18:40:00.000Z"),
  };
}

function stage(overrides: Partial<StageTrocaPendente> = {}): StageTrocaPendente {
  return {
    id: "stage-1",
    codCar: 384,
    destino: "Teste - Dezembro",
    situacao: "FECHADA",
    previsaoSaida: new Date("2026-12-05T00:00:00.000Z"),
    viagemFechadaEm: new Date("2026-12-01T18:40:00.000Z"),
    identificadorFicou: null,
    cliente: "Cliente A",
    codCli: "C1",
    numPed: "10",
    origem: "TROCA",
    ...overrides,
  };
}
