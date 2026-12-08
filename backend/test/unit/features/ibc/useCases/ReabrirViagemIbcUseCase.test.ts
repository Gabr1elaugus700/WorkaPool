import { describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import { Role } from "@prisma/client";
import { ReabrirViagemIbcUseCase } from "../../../../../src/features/ibc/useCases/ReabrirViagemIbc.use-case";
import { IIbcExpedicaoRepository } from "../../../../../src/features/ibc/repositories/IIbcExpedicaoRepository";
import {
  EntradaParaReabrir,
  FotoParaReabrirViagem,
  IIbcConciliacaoRepository,
  MarcaConciliacaoSalva,
  ReabrirViagemComando,
} from "../../../../../src/features/ibc/repositories/IbcConciliacaoRepository";
import { AppError } from "../../../../../src/utils/AppError";
import { CargaPedidoIbcSnapshot } from "../../../../../src/features/ibc/types/IbcExpedicao.types";

const FECHADA = new Date("2026-12-01T18:40:00.000Z");
const NOW = new Date("2026-12-08T15:00:00.000Z");
const ABERTO_NESTE_FECHAMENTO = new Date("2026-12-01T18:40:01.000Z");
const ABERTO_VIAGEM_ANTERIOR = new Date("2026-06-01T12:00:00.000Z");

const pedido = (): CargaPedidoIbcSnapshot => ({
  numPed: "10",
  codCli: "B",
  cliente: "Beta",
  quantidadeEsperadaTotal: 2,
  quantidadeEsperadaVenda: 2,
  quantidadeEsperadaEmprestimo: 0,
  ibcInvalido: false,
  posCar: 1,
  gruposCodigo: [],
});

function marca(alocacaoIbcId: string, destino: MarcaConciliacaoSalva["destino"] = "RETORNOU"): MarcaConciliacaoSalva {
  return {
    alocacaoIbcId,
    destino,
    modalidade: destino === "RETORNOU" ? null : "VENDA",
    numPed: destino === "RETORNOU" ? null : "10",
    ibcEntradaId: null,
  };
}

type ContainerVivo = FotoParaReabrirViagem["containers"][number] & {
  custodia: "PATIO" | "EM_VIAGEM" | "ENTRADA" | "CLIENTE";
  aptidao: "APTO" | "INAPTO";
};

type InspecaoViva = { id: string; entradaPatioId: string };

type EstadoReabertura = {
  viagemFechadaEm: Date | null;
  viagemFechadaPorId: string | null;
  marcas: MarcaConciliacaoSalva[];
  chegaramAMais: number;
  quantidadeLinhasChegaramAMais: number;
  quantidadeStages: number;
  entradas: EntradaParaReabrir[];
  inspecoes: InspecaoViva[];
  containers: ContainerVivo[];
  encerradaEm: Map<string, Date | null>;
};

function container(
  ibcId: string,
  alocacaoIbcId: string,
  over: Partial<Pick<ContainerVivo, "dataLimite" | "motivoInaptidao">> = {},
): ContainerVivo {
  return {
    ibcId,
    alocacaoIbcId,
    dataLimite: new Date("2027-06-01T00:00:00.000Z"),
    motivoInaptidao: "AGUARDANDO_INSPECAO",
    custodia: "ENTRADA",
    aptidao: "INAPTO",
    ...over,
  };
}

function entradaPendente(id: string, ibcId: string, abertoEm = ABERTO_NESTE_FECHAMENTO): EntradaParaReabrir {
  return { id, ibcId, status: "PENDENTE", origem: "RETORNO", abertoEm };
}

function estadoRetornou(): EstadoReabertura {
  const containers = [container("ibc-1", "aloc-1"), container("ibc-2", "aloc-2")];
  return {
    viagemFechadaEm: FECHADA,
    viagemFechadaPorId: "quem-fechou",
    marcas: [marca("aloc-1"), marca("aloc-2")],
    chegaramAMais: 0,
    quantidadeLinhasChegaramAMais: 0,
    quantidadeStages: 0,
    entradas: [
      entradaPendente("entrada-1", "ibc-1"),
      entradaPendente("entrada-2", "ibc-2"),
      {
        id: "entrada-antiga",
        ibcId: "ibc-1",
        status: "CONCLUIDA",
        origem: "RETORNO",
        abertoEm: ABERTO_VIAGEM_ANTERIOR,
      },
    ],
    inspecoes: [
      { id: "insp-1", entradaPatioId: "entrada-1" },
      { id: "insp-2", entradaPatioId: "entrada-2" },
      { id: "insp-antiga", entradaPatioId: "entrada-antiga" },
    ],
    containers,
    encerradaEm: new Map(containers.map((item) => [item.alocacaoIbcId, FECHADA])),
  };
}

function aplicarReabertura(estado: EstadoReabertura, cmd: ReabrirViagemComando): void {
  const canceladas = new Set(cmd.entradaIds);
  estado.inspecoes = estado.inspecoes.filter((inspecao) => !canceladas.has(inspecao.entradaPatioId));
  estado.entradas = estado.entradas.filter((entrada) => !canceladas.has(entrada.id));
  for (const efeito of cmd.efeitos) {
    const alvo = estado.containers.find((item) => item.ibcId === efeito.ibcId && item.alocacaoIbcId === efeito.alocacaoIbcId);
    assert.ok(alvo, `efeito sem container ${efeito.ibcId}`);
    alvo.custodia = "EM_VIAGEM";
    alvo.aptidao = efeito.aptidao;
    alvo.motivoInaptidao = efeito.motivoInaptidao;
    estado.encerradaEm.set(efeito.alocacaoIbcId, null);
  }
  estado.viagemFechadaEm = null;
  estado.viagemFechadaPorId = null;
}

function montar(estado: EstadoReabertura, actorRole: Role = Role.ADMIN) {
  const marcasAntes = estado.marcas.map((item) => ({ ...item }));
  const reabrirViagem = mock.fn(async (cmd: ReabrirViagemComando) => {
    aplicarReabertura(estado, cmd);
  });
  const conciliacoes = {
    findPorCarga: async () => ({
      id: "exp-1",
      viagemFechadaEm: estado.viagemFechadaEm,
      viagemFechadaPorId: estado.viagemFechadaPorId,
      chegaramAMais: estado.chegaramAMais,
    }),
    carregarParaReabrir: async (): Promise<FotoParaReabrirViagem> => ({
      marcas: estado.marcas,
      chegaramAMais: estado.chegaramAMais,
      quantidadeLinhasChegaramAMais: estado.quantidadeLinhasChegaramAMais,
      quantidadeStages: estado.quantidadeStages,
      entradas: estado.entradas,
      containers: estado.containers,
    }),
    reabrirViagem,
  } as unknown as IIbcConciliacaoRepository;
  const expedicoes = {
    getCargaByCodCar: async () => ({
      id: "carga-1",
      codCar: 202,
      destino: "Blumenau",
      situacao: "FECHADA",
      previsaoSaida: FECHADA,
    }),
    listPedidosIbcByCargaId: async () => [pedido()],
  } as unknown as IIbcExpedicaoRepository;
  const useCase = new ReabrirViagemIbcUseCase(expedicoes, conciliacoes, () => NOW);
  return {
    marcasAntes,
    reabrirViagem,
    run: () => useCase.execute({ codCar: 202, actorRole, actorId: "actor-1" }),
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

describe("ReabrirViagemIbcUseCase", () => {
  it("recusa ALMOX e não grava a reabertura", async () => {
    const reabrirViagem = mock.fn(async () => undefined);
    await assert.rejects(
      () => new ReabrirViagemIbcUseCase(
        {} as IIbcExpedicaoRepository,
        { reabrirViagem } as unknown as IIbcConciliacaoRepository,
      ).execute({ codCar: 202, actorRole: Role.ALMOX, actorId: "almox-1" }),
      recusa("IBC_VIAGEM_REABERTURA_FORBIDDEN", 403),
    );
    assert.equal(reabrirViagem.mock.callCount(), 0);
  });

  it("devolve a viagem só de Retornou para Em viagem, cancela as entradas pendentes e mantém as marcas", async () => {
    const estado = estadoRetornou();
    const { marcasAntes, reabrirViagem, run } = montar(estado);

    const result = await run();

    assert.deepEqual(result, { codCar: 202, expedicaoIbcId: "exp-1" });
    assert.equal(reabrirViagem.mock.callCount(), 1);
    assert.equal(estado.viagemFechadaEm, null);
    assert.equal(estado.viagemFechadaPorId, null);
    assert.deepEqual(estado.marcas, marcasAntes);
    assert.deepEqual(estado.entradas.map((entrada) => entrada.id), ["entrada-antiga"]);
    assert.deepEqual(estado.inspecoes.map((inspecao) => inspecao.id), ["insp-antiga"]);
    assert.deepEqual(
      estado.containers.map((item) => [item.ibcId, item.custodia, item.aptidao, item.motivoInaptidao]),
      [
        ["ibc-1", "EM_VIAGEM", "APTO", null],
        ["ibc-2", "EM_VIAGEM", "APTO", null],
      ],
    );
    assert.equal(estado.encerradaEm.get("aloc-1"), null);
    assert.equal(estado.encerradaEm.get("aloc-2"), null);
  });

  it("mantém Inapto por Data limite quando o motivo já é esse ou a data já venceu", async () => {
    const estado = estadoRetornou();
    estado.containers[0] = container("ibc-1", "aloc-1", {
      motivoInaptidao: "DATA_LIMITE",
      dataLimite: new Date("2027-01-01T00:00:00.000Z"),
    });
    estado.containers[1] = container("ibc-2", "aloc-2", {
      motivoInaptidao: "AGUARDANDO_INSPECAO",
      dataLimite: new Date("2026-12-08T00:00:00.000Z"),
    });
    const { run } = montar(estado);

    await run();

    assert.deepEqual(
      estado.containers.map((item) => [item.ibcId, item.custodia, item.aptidao, item.motivoInaptidao]),
      [
        ["ibc-1", "EM_VIAGEM", "INAPTO", "DATA_LIMITE"],
        ["ibc-2", "EM_VIAGEM", "INAPTO", "DATA_LIMITE"],
      ],
    );
  });

  it("recusa quando uma entrada deste fechamento já foi concluída e não grava", async () => {
    const estado = estadoRetornou();
    estado.entradas[0] = { ...estado.entradas[0], status: "CONCLUIDA" };
    const { reabrirViagem, run } = montar(estado);

    await assert.rejects(() => run(), recusa("IBC_REABERTURA_ENTRADA_CONCLUIDA", 409));

    assert.equal(reabrirViagem.mock.callCount(), 0);
    assert.equal(estado.viagemFechadaEm, FECHADA);
    assert.equal(estado.viagemFechadaPorId, "quem-fechou");
    assert.equal(estado.entradas[0]?.status, "CONCLUIDA");
    assert.equal(estado.containers[0]?.custodia, "ENTRADA");
    assert.equal(estado.inspecoes.some((inspecao) => inspecao.id === "insp-1"), true);
  });

  it("recusa Ficou, Troca, Chegaram a mais ou Stage de troca sem gravar", async () => {
    const casos: Array<(estado: EstadoReabertura) => void> = [
      (estado) => { estado.marcas[0] = marca("aloc-1", "FICOU"); },
      (estado) => { estado.marcas[0] = marca("aloc-1", "TROCA"); },
      (estado) => { estado.chegaramAMais = 2; },
      (estado) => { estado.quantidadeLinhasChegaramAMais = 1; },
      (estado) => { estado.quantidadeStages = 1; },
    ];
    for (const aplicar of casos) {
      const estado = estadoRetornou();
      aplicar(estado);
      const { reabrirViagem, run } = montar(estado);
      await assert.rejects(() => run(), recusa("IBC_REABERTURA_FORA_DO_RECORTE", 409));
      assert.equal(reabrirViagem.mock.callCount(), 0);
      assert.equal(estado.viagemFechadaEm, FECHADA);
      assert.equal(estado.containers[0]?.custodia, "ENTRADA");
    }
  });

  it("recusa viagem ainda aberta e não grava", async () => {
    const estado = estadoRetornou();
    estado.viagemFechadaEm = null;
    estado.viagemFechadaPorId = null;
    const { reabrirViagem, run } = montar(estado);

    await assert.rejects(() => run(), recusa("IBC_VIAGEM_NAO_FECHADA", 409));

    assert.equal(reabrirViagem.mock.callCount(), 0);
    assert.equal(estado.containers[0]?.custodia, "ENTRADA");
  });

  it("aceita GERENTE_DPTO e devolve a carga com a expedição", async () => {
    const estado = estadoRetornou();
    const { run } = montar(estado, Role.GERENTE_DPTO);

    assert.deepEqual(await run(), { codCar: 202, expedicaoIbcId: "exp-1" });
    assert.equal(estado.viagemFechadaEm, null);
  });

  it("recusa LOGISTICA e os demais papéis sem gravar", async () => {
    for (const actorRole of [Role.LOGISTICA, Role.USER, Role.VENDAS, Role.MOTORISTA]) {
      const reabrirViagem = mock.fn(async () => undefined);
      await assert.rejects(
        () => new ReabrirViagemIbcUseCase(
          {} as IIbcExpedicaoRepository,
          { reabrirViagem } as unknown as IIbcConciliacaoRepository,
        ).execute({ codCar: 202, actorRole, actorId: "x" }),
        recusa("IBC_VIAGEM_REABERTURA_FORBIDDEN", 403),
      );
      assert.equal(reabrirViagem.mock.callCount(), 0);
    }
  });
});
