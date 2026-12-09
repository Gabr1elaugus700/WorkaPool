import { describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import { Role } from "@prisma/client";
import { CancelarInspecaoEntradaIbcUseCase } from "../../../../../src/features/ibc/useCases/CancelarInspecaoEntradaIbc.use-case";
import { IIbcExpedicaoRepository } from "../../../../../src/features/ibc/repositories/IIbcExpedicaoRepository";
import {
  CancelarInspecaoEntradaComando,
  EntradaParaReabrir,
  FotoParaReabrirViagem,
  IIbcConciliacaoRepository,
  SaldoParaReabrir,
} from "../../../../../src/features/ibc/repositories/IbcConciliacaoRepository";
import { AppError } from "../../../../../src/utils/AppError";

const FECHADA = new Date("2026-12-01T18:40:00.000Z");
const ABERTO = new Date("2026-12-01T18:40:01.000Z");

type Inspecao = { id: string; entradaPatioId: string };
type Card = {
  id: string;
  ibcId?: string | null;
  resolucao?: "ABERTURA" | "VENDA" | "CADASTRO_NOVO" | null;
  entradaPatioIbcId?: string | null;
};
type Container = FotoParaReabrirViagem["containers"][number];

type Estado = {
  viagemFechadaEm: Date | null;
  chegaramAMais: number;
  marcas: FotoParaReabrirViagem["marcas"];
  entradas: EntradaParaReabrir[];
  inspecoes: Inspecao[];
  entradasChegaramAMais: Card[];
  containers: Container[];
  saldos: SaldoParaReabrir[];
};

function estadoRetornouConcluido(): Estado {
  return {
    viagemFechadaEm: FECHADA,
    chegaramAMais: 4,
    marcas: [{
      alocacaoIbcId: "aloc-1",
      destino: "RETORNOU",
      modalidade: null,
      numPed: null,
      ibcEntradaId: null,
    }],
    entradas: [{
      id: "entrada-1",
      ibcId: "ibc-1",
      status: "CONCLUIDA",
      origem: "RETORNO",
      abertoEm: ABERTO,
    }],
    inspecoes: [{ id: "insp-1", entradaPatioId: "entrada-1" }],
    entradasChegaramAMais: [{ id: "card-aberto", resolucao: null, ibcId: null, entradaPatioIbcId: null }],
    containers: [{
      ibcId: "ibc-1",
      alocacaoIbcId: "aloc-1",
      dataLimite: new Date("2027-06-01T00:00:00.000Z"),
      motivoInaptidao: null,
      custodia: "PATIO",
      motivoBaixa: null,
      trocaEntradaId: null,
      alocacaoEncerradaId: null,
    }],
    saldos: [
      { id: "credito-retorno", tipo: "CREDITO_RETORNO", ibcId: "ibc-1", expedicaoIbcId: "exp-1", createdAt: FECHADA },
      { id: "credito-container", tipo: "CREDITO_CONTAINER", ibcId: "ibc-venda", expedicaoIbcId: "exp-1", createdAt: FECHADA },
    ],
  };
}

function aplicarCancelamento(estado: Estado, cmd: CancelarInspecaoEntradaComando): void {
  const ids = new Set(cmd.entradaIds);
  estado.inspecoes = estado.inspecoes.filter((inspecao) => !ids.has(inspecao.entradaPatioId));
  estado.entradas = estado.entradas.filter((entrada) => !ids.has(entrada.id));
  for (const card of estado.entradasChegaramAMais) {
    if (card.entradaPatioIbcId && ids.has(card.entradaPatioIbcId)) card.entradaPatioIbcId = null;
  }
  const devolver = new Set(cmd.ibcIdsDevolverEntrada);
  for (const container of estado.containers) {
    if (devolver.has(container.ibcId) && container.custodia === "PATIO") container.custodia = "ENTRADA";
  }
}

function montar(estado: Estado, actorRole: Role = Role.ADMIN) {
  const cancelarInspecaoEntrada = mock.fn(async (cmd: CancelarInspecaoEntradaComando) => {
    aplicarCancelamento(estado, cmd);
  });
  const conciliacoes = {
    findPorCarga: async () => ({
      id: "exp-1",
      viagemFechadaEm: estado.viagemFechadaEm,
      viagemFechadaPorId: "quem-fechou",
      chegaramAMais: estado.chegaramAMais,
    }),
    carregarParaReabrir: async (): Promise<FotoParaReabrirViagem> => ({
      marcas: estado.marcas,
      chegaramAMais: estado.chegaramAMais,
      linhasChegaramAMais: [],
      entradasChegaramAMais: estado.entradasChegaramAMais,
      stages: [],
      entradas: estado.entradas,
      inspecoes: estado.inspecoes,
      containers: estado.containers,
      saldos: estado.saldos,
      avisoIds: [],
      outbox: [],
    }),
    cancelarInspecaoEntrada,
  } as unknown as IIbcConciliacaoRepository;
  const expedicoes = {
    getCargaByCodCar: async () => ({
      id: "carga-1",
      codCar: 202,
      destino: "Blumenau",
      situacao: "FECHADA",
      previsaoSaida: FECHADA,
    }),
    listPedidosIbcByCargaId: async () => [{
      numPed: "10",
      codCli: "B",
      cliente: "Beta",
      quantidadeEsperadaTotal: 1,
      quantidadeEsperadaVenda: 1,
      quantidadeEsperadaEmprestimo: 0,
      ibcInvalido: false,
      posCar: 1,
      gruposCodigo: [],
    }],
  } as unknown as IIbcExpedicaoRepository;
  const useCase = new CancelarInspecaoEntradaIbcUseCase(expedicoes, conciliacoes);
  return {
    cancelarInspecaoEntrada,
    run: () => useCase.execute({ codCar: 202, actorRole, confirmado: true }),
  };
}

function recusa(code: string, statusCode: number) {
  return (error: unknown) => {
    assert.ok(error instanceof AppError);
    assert.equal(error.code, code);
    assert.equal(error.statusCode, statusCode);
    return true;
  };
}

describe("CancelarInspecaoEntradaIbcUseCase", () => {
  it("desfaz a inspeção e a entrada concluída de Retornou sem reabrir a viagem", async () => {
    const estado = estadoRetornouConcluido();
    const marcasAntes = estado.marcas.map((marca) => ({ ...marca }));
    const { cancelarInspecaoEntrada, run } = montar(estado);

    const result = await run();

    assert.deepEqual(result, { codCar: 202, expedicaoIbcId: "exp-1" });
    assert.equal(cancelarInspecaoEntrada.mock.callCount(), 1);
    assert.equal(estado.viagemFechadaEm, FECHADA);
    assert.equal(estado.chegaramAMais, 4);
    assert.deepEqual(estado.entradas, []);
    assert.deepEqual(estado.inspecoes, []);
    assert.equal(estado.containers[0]?.custodia, "ENTRADA");
    assert.deepEqual(estado.saldos.map((saldo) => saldo.id), ["credito-retorno", "credito-container"]);
    assert.deepEqual(estado.entradasChegaramAMais.map((card) => card.id), ["card-aberto"]);
    assert.deepEqual(estado.marcas, marcasAntes);
  });

  it("devolve o Chegaram a mais concluído para a Entrada, como Retornou, sem tratar como Troca", async () => {
    const estado = estadoRetornouConcluido();
    estado.chegaramAMais = 2;
    estado.entradas = [{
      id: "entrada-extra",
      ibcId: "ibc-extra",
      status: "CONCLUIDA",
      origem: "CHEGARAM_A_MAIS",
      abertoEm: ABERTO,
    }];
    estado.inspecoes = [{ id: "insp-extra", entradaPatioId: "entrada-extra" }];
    estado.entradasChegaramAMais = [{
      id: "card-venda",
      resolucao: "VENDA",
      ibcId: "ibc-extra",
      entradaPatioIbcId: "entrada-extra",
    }];
    estado.containers = [{
      ibcId: "ibc-extra",
      alocacaoIbcId: null,
      dataLimite: null,
      motivoInaptidao: null,
      custodia: "PATIO",
      motivoBaixa: "VENDA",
      trocaEntradaId: null,
      alocacaoEncerradaId: null,
    }];
    estado.saldos = [
      { id: "credito-retorno", tipo: "CREDITO_RETORNO", ibcId: "ibc-extra", expedicaoIbcId: "exp-1", createdAt: FECHADA },
      { id: "credito-container", tipo: "CREDITO_CONTAINER", ibcId: "ibc-extra", expedicaoIbcId: "exp-1", createdAt: FECHADA },
    ];
    const { run } = montar(estado, Role.GERENTE_DPTO);

    await run();

    assert.equal(estado.viagemFechadaEm, FECHADA);
    assert.equal(estado.chegaramAMais, 2);
    assert.deepEqual(estado.entradas, []);
    assert.deepEqual(estado.inspecoes, []);
    assert.equal(estado.containers[0]?.custodia, "ENTRADA");
    assert.equal(estado.containers[0]?.motivoBaixa, "VENDA");
    assert.equal(estado.containers[0]?.trocaEntradaId, null);
    assert.equal(estado.entradasChegaramAMais[0]?.resolucao, "VENDA");
    assert.equal(estado.entradasChegaramAMais[0]?.entradaPatioIbcId, null);
    assert.deepEqual(estado.saldos.map((saldo) => saldo.id), ["credito-retorno", "credito-container"]);
  });

  it("recusa ALMOX e a confirmação falsa antes de gravar", async () => {
    const gravar = mock.fn(async () => undefined);
    const useCase = new CancelarInspecaoEntradaIbcUseCase(
      {} as IIbcExpedicaoRepository,
      { cancelarInspecaoEntrada: gravar } as unknown as IIbcConciliacaoRepository,
    );

    await assert.rejects(
      () => useCase.execute({ codCar: 202, actorRole: Role.ALMOX, confirmado: true }),
      recusa("IBC_CANCELAR_INSPECAO_ENTRADA_FORBIDDEN", 403),
    );
    await assert.rejects(
      () => useCase.execute({ codCar: 202, actorRole: Role.ADMIN, confirmado: false }),
      recusa("IBC_CANCELAR_INSPECAO_ENTRADA_CONFIRMACAO", 400),
    );
    assert.equal(gravar.mock.callCount(), 0);
  });
});
