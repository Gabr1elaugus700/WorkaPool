import { describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import { Role } from "@prisma/client";
import { ReabrirViagemIbcUseCase } from "../../../../../src/features/ibc/useCases/ReabrirViagemIbc.use-case";
import { IIbcExpedicaoRepository } from "../../../../../src/features/ibc/repositories/IIbcExpedicaoRepository";
import {
  EntradaParaReabrir,
  FotoParaReabrirViagem,
  IIbcConciliacaoRepository,
  LinhaChegaramAMaisParaReabrir,
  MarcaConciliacaoSalva,
  OutboxViagemFechadaParaReabrir,
  ReabrirViagemComando,
  SaldoParaReabrir,
  StageParaReabrir,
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
  aptidao: "APTO" | "INAPTO";
  baixaViagemEm: Date | null;
};

type InspecaoViva = { id: string; entradaPatioId: string };

type EstadoReabertura = {
  viagemFechadaEm: Date | null;
  viagemFechadaPorId: string | null;
  marcas: MarcaConciliacaoSalva[];
  chegaramAMais: number;
  linhasChegaramAMais: LinhaChegaramAMaisParaReabrir[];
  entradasChegaramAMais: {
    id: string;
    ibcId?: string | null;
    resolucao?: "ABERTURA" | "VENDA" | "CADASTRO_NOVO" | null;
    entradaPatioIbcId?: string | null;
  }[];
  stages: StageParaReabrir[];
  entradas: EntradaParaReabrir[];
  inspecoes: InspecaoViva[];
  containers: ContainerVivo[];
  encerradaEm: Map<string, Date | null>;
  prazos: Map<string, Date | null>;
  saldos: SaldoParaReabrir[];
  avisoIds: string[];
  outbox: OutboxViagemFechadaParaReabrir[];
};

function container(
  ibcId: string,
  alocacaoIbcId: string | null,
  over: Partial<Pick<ContainerVivo, "dataLimite" | "motivoInaptidao" | "custodia" | "aptidao" | "motivoBaixa" | "baixaViagemEm" | "trocaEntradaId" | "alocacaoEncerradaId">> = {},
): ContainerVivo {
  return {
    ibcId,
    alocacaoIbcId,
    dataLimite: new Date("2027-06-01T00:00:00.000Z"),
    motivoInaptidao: "AGUARDANDO_INSPECAO",
    custodia: "ENTRADA",
    aptidao: "INAPTO",
    motivoBaixa: null,
    baixaViagemEm: null,
    trocaEntradaId: null,
    alocacaoEncerradaId: null,
    ...over,
  };
}

function entradaPendente(id: string, ibcId: string, abertoEm = ABERTO_NESTE_FECHAMENTO): EntradaParaReabrir {
  return { id, ibcId, status: "PENDENTE", origem: "RETORNO", abertoEm };
}

function saldo(
  id: string,
  tipo: SaldoParaReabrir["tipo"],
  ibcId: string,
  expedicaoIbcId: string | null,
  createdAt: Date,
): SaldoParaReabrir {
  return { id, tipo, ibcId, expedicaoIbcId, createdAt };
}

function estadoFechado(): EstadoReabertura {
  return {
    ...estadoRetornou(),
    marcas: [],
    chegaramAMais: 0,
    linhasChegaramAMais: [],
    entradasChegaramAMais: [],
    stages: [],
    entradas: [],
    inspecoes: [],
    containers: [],
    encerradaEm: new Map(),
    prazos: new Map(),
    saldos: [],
    avisoIds: [],
    outbox: [],
  };
}

function estadoRetornou(): EstadoReabertura {
  const containers = [container("ibc-1", "aloc-1"), container("ibc-2", "aloc-2")];
  return {
    viagemFechadaEm: FECHADA,
    viagemFechadaPorId: "quem-fechou",
    marcas: [marca("aloc-1"), marca("aloc-2")],
    chegaramAMais: 0,
    linhasChegaramAMais: [],
    entradasChegaramAMais: [],
    stages: [],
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
      { id: "insp-antiga", entradaPatioId: "entrada-antiga" },
    ],
    containers,
    encerradaEm: new Map(containers.flatMap((item) => (
      item.alocacaoIbcId ? [[item.alocacaoIbcId, FECHADA] as const] : []
    ))),
    prazos: new Map(),
    saldos: [],
    avisoIds: [],
    outbox: [],
  };
}

function aplicarReabertura(estado: EstadoReabertura, cmd: ReabrirViagemComando): void {
  const canceladas = new Set(cmd.entradaIds);
  estado.inspecoes = estado.inspecoes.filter((inspecao) => !canceladas.has(inspecao.entradaPatioId));
  estado.entradas = estado.entradas.filter((entrada) => !canceladas.has(entrada.id));
  for (const efeito of cmd.efeitos) {
    const alvo = estado.containers.find((item) => item.ibcId === efeito.ibcId);
    assert.ok(alvo, `efeito sem container ${efeito.ibcId}`);
    alvo.custodia = efeito.custodia;
    if (efeito.aptidao) {
      alvo.aptidao = efeito.aptidao.aptidao;
      alvo.motivoInaptidao = efeito.aptidao.motivoInaptidao;
    }
    if (efeito.atualizarBaixa) {
      alvo.motivoBaixa = efeito.motivoBaixa;
      alvo.baixaViagemEm = null;
    }
    if (efeito.limparTrocaEntrada) alvo.trocaEntradaId = null;
    if (efeito.reabrirAlocacao && efeito.alocacaoIbcId) {
      estado.encerradaEm.set(efeito.alocacaoIbcId, null);
    }
    if (efeito.limparPrazo && efeito.alocacaoIbcId) {
      estado.prazos.set(efeito.alocacaoIbcId, null);
    }
  }
  const stages = new Set(cmd.stageIds);
  estado.stages = estado.stages.filter((stage) => !stages.has(stage.id));
  const cards = new Set(cmd.entradaChegaramAMaisIds ?? []);
  estado.entradasChegaramAMais = estado.entradasChegaramAMais.filter((card) => !cards.has(card.id));
  const saldos = new Set(cmd.saldoIds);
  estado.saldos = estado.saldos.filter((saldo) => !saldos.has(saldo.id));
  const avisos = new Set(cmd.avisoIds);
  estado.avisoIds = estado.avisoIds.filter((id) => !avisos.has(id));
  const outbox = new Set(cmd.outboxIds);
  estado.outbox = estado.outbox.filter((evento) => !outbox.has(evento.id));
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
      linhasChegaramAMais: estado.linhasChegaramAMais,
      entradasChegaramAMais: estado.entradasChegaramAMais,
      stages: estado.stages,
      entradas: estado.entradas,
      inspecoes: estado.inspecoes,
      containers: estado.containers,
      saldos: estado.saldos,
      avisoIds: estado.avisoIds,
      outbox: estado.outbox,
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
    run: () => useCase.execute({ codCar: 202, actorRole }),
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
      ).execute({ codCar: 202, actorRole: Role.ALMOX }),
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

  it("recusa reabrir quando a inspeção deste fechamento ainda está gravada", async () => {
    const estado = estadoRetornou();
    estado.inspecoes.push({ id: "insp-1", entradaPatioId: "entrada-1" });
    const { reabrirViagem, run } = montar(estado);

    await assert.rejects(() => run(), recusa("IBC_REABERTURA_INSPECAO_NAO_CANCELADA", 409));

    assert.equal(reabrirViagem.mock.callCount(), 0);
    assert.equal(estado.viagemFechadaEm, FECHADA);
    assert.equal(estado.inspecoes.some((inspecao) => inspecao.id === "insp-1"), true);
    assert.equal(estado.containers[0]?.custodia, "ENTRADA");
  });

  it("recusa quando uma entrada deste fechamento já foi concluída e não grava", async () => {
    const estado = estadoRetornou();
    estado.entradas[0] = { ...estado.entradas[0], status: "CONCLUIDA" };
    estado.inspecoes.push({ id: "insp-1", entradaPatioId: "entrada-1" });
    const { reabrirViagem, run } = montar(estado);

    await assert.rejects(() => run(), recusa("IBC_REABERTURA_ENTRADA_CONCLUIDA", 409));

    assert.equal(reabrirViagem.mock.callCount(), 0);
    assert.equal(estado.viagemFechadaEm, FECHADA);
    assert.equal(estado.viagemFechadaPorId, "quem-fechou");
    assert.equal(estado.entradas[0]?.status, "CONCLUIDA");
    assert.equal(estado.containers[0]?.custodia, "ENTRADA");
    assert.equal(estado.inspecoes.some((inspecao) => inspecao.id === "insp-1"), true);
  });

  it("devolve Ficou como Venda para Em viagem, sem motivo de baixa e sem a data daquele fechamento", async () => {
    const estado = estadoRetornou();
    estado.containers[0] = container("ibc-1", "aloc-1", {
      custodia: "CLIENTE",
      aptidao: "APTO",
      motivoInaptidao: null,
      motivoBaixa: "VENDA",
      baixaViagemEm: FECHADA,
    });
    estado.marcas[0] = marca("aloc-1", "FICOU");
    estado.entradas = estado.entradas.filter((entrada) => entrada.ibcId !== "ibc-1");
    estado.inspecoes = estado.inspecoes.filter((inspecao) => inspecao.entradaPatioId !== "entrada-1");
    estado.encerradaEm.set("aloc-1", null);
    const { run } = montar(estado);

    await run();

    const ficou = estado.containers.find((item) => item.ibcId === "ibc-1");
    assert.equal(ficou?.custodia, "EM_VIAGEM");
    assert.equal(ficou?.motivoBaixa, null);
    assert.equal(ficou?.baixaViagemEm, null);
    assert.equal(estado.encerradaEm.get("aloc-1"), null);
    assert.equal(estado.viagemFechadaEm, null);
    assert.equal(estado.marcas[0]?.destino, "FICOU");
  });

  it("devolve Ficou como Empréstimo para Em viagem sem o prazo deste fechamento", async () => {
    const estado = estadoFechado();
    estado.marcas = [{ ...marca("aloc-1", "FICOU"), modalidade: "EMPRESTIMO" }];
    estado.containers = [container("ibc-1", "aloc-1", {
      custodia: "CLIENTE",
      aptidao: "APTO",
      motivoInaptidao: null,
    })];
    estado.prazos.set("aloc-1", new Date("2027-03-01T18:40:00.000Z"));
    const { run } = montar(estado);

    await run();

    const ficou = estado.containers[0];
    assert.equal(ficou?.custodia, "EM_VIAGEM");
    assert.equal(ficou?.motivoBaixa, null);
    assert.equal(estado.prazos.get("aloc-1"), null);
    assert.equal(estado.marcas[0]?.destino, "FICOU");
    assert.equal(estado.viagemFechadaEm, null);
  });

  it("desfaz a troca realizada: quem saiu volta a Em viagem e quem voltou fica no cliente com a alocação aberta", async () => {
    const estado = estadoFechado();
    estado.marcas = [{
      ...marca("aloc-out", "TROCA"),
      modalidade: "EMPRESTIMO",
      classificacaoTroca: "REALIZADA",
      ibcVoltouId: "ibc-in",
    }];
    estado.containers = [
      container("ibc-out", "aloc-out", {
        custodia: "CLIENTE",
        aptidao: "APTO",
        motivoInaptidao: null,
        trocaEntradaId: "ibc-in",
      }),
      container("ibc-in", null, {
        custodia: "ENTRADA",
        alocacaoEncerradaId: "aloc-in",
      }),
    ];
    estado.prazos.set("aloc-out", new Date("2027-03-01T18:40:00.000Z"));
    estado.encerradaEm.set("aloc-in", FECHADA);
    estado.entradas = [entradaPendente("entrada-in", "ibc-in")];
    const { run } = montar(estado);

    await run();

    const saiu = estado.containers.find((item) => item.ibcId === "ibc-out");
    const voltou = estado.containers.find((item) => item.ibcId === "ibc-in");
    assert.equal(saiu?.custodia, "EM_VIAGEM");
    assert.equal(saiu?.trocaEntradaId, null);
    assert.equal(estado.prazos.get("aloc-out"), null);
    assert.equal(voltou?.custodia, "CLIENTE");
    assert.equal(voltou?.aptidao, "INAPTO");
    assert.equal(voltou?.motivoInaptidao, "AGUARDANDO_INSPECAO");
    assert.equal(estado.encerradaEm.get("aloc-in"), null);
    assert.deepEqual(estado.entradas, []);
    assert.deepEqual(estado.inspecoes, []);
    assert.equal(estado.marcas[0]?.classificacaoTroca, "REALIZADA");
    assert.equal(estado.marcas[0]?.ibcVoltouId, "ibc-in");
  });

  it("devolve Chegaram a mais que era abertura ao cliente e apaga só o crédito de retorno deste fechamento", async () => {
    const estado = estadoFechado();
    estado.chegaramAMais = 1;
    estado.linhasChegaramAMais = [{ ibcId: "ibc-ex", semIdentificador: false }];
    estado.containers = [container("ibc-ex", null, {
      custodia: "ENTRADA",
      alocacaoEncerradaId: "aloc-ex",
      dataLimite: new Date("2026-12-08T00:00:00.000Z"),
    })];
    estado.encerradaEm.set("aloc-ex", FECHADA);
    estado.entradas = [entradaPendente("entrada-ex", "ibc-ex")];
    estado.saldos = [
      saldo("credito-antigo", "CREDITO_RETORNO", "ibc-ex", "exp-antiga", ABERTO_VIAGEM_ANTERIOR),
      saldo("credito-deste", "CREDITO_RETORNO", "ibc-ex", "exp-antiga", FECHADA),
    ];
    const linhasAntes = estado.linhasChegaramAMais.map((linha) => ({ ...linha }));
    const { run } = montar(estado);

    await run();

    const chegou = estado.containers[0];
    assert.equal(chegou?.custodia, "CLIENTE");
    assert.equal(chegou?.aptidao, "INAPTO");
    assert.equal(chegou?.motivoInaptidao, "AGUARDANDO_INSPECAO");
    assert.equal(estado.encerradaEm.get("aloc-ex"), null);
    assert.deepEqual(estado.saldos.map((item) => item.id), ["credito-antigo"]);
    assert.deepEqual(estado.linhasChegaramAMais, linhasAntes);
    assert.equal(estado.chegaramAMais, 1);
    assert.deepEqual(estado.entradas, []);
  });

  it("devolve Chegaram a mais que era venda ao cliente como Venda, sem restaurar a data da baixa", async () => {
    const estado = estadoFechado();
    estado.linhasChegaramAMais = [{ ibcId: "ibc-venda", semIdentificador: false }];
    estado.containers = [container("ibc-venda", null, {
      custodia: "ENTRADA",
      motivoBaixa: null,
      baixaViagemEm: null,
      alocacaoEncerradaId: "aloc-venda",
    })];
    estado.encerradaEm.set("aloc-venda", FECHADA);
    estado.entradas = [entradaPendente("entrada-venda", "ibc-venda")];
    estado.saldos = [saldo("credito-container", "CREDITO_CONTAINER", "ibc-venda", "exp-1", FECHADA)];
    const { run } = montar(estado);

    await run();

    const chegou = estado.containers[0];
    assert.equal(chegou?.custodia, "CLIENTE");
    assert.equal(chegou?.motivoBaixa, "VENDA");
    assert.equal(chegou?.baixaViagemEm, null);
    assert.equal(chegou?.aptidao, "INAPTO");
    assert.equal(chegou?.motivoInaptidao, "AGUARDANDO_INSPECAO");
    assert.equal(estado.encerradaEm.get("aloc-venda"), FECHADA);
    assert.deepEqual(estado.saldos, []);
    assert.equal(estado.linhasChegaramAMais[0]?.ibcId, "ibc-venda");
  });

  it("devolve o container de troca que já estava no pátio para o Pátio, inapto, salvo Data limite", async () => {
    const estado = estadoFechado();
    estado.marcas = [
      { ...marca("aloc-out", "TROCA"), modalidade: "EMPRESTIMO", ibcEntradaId: "ibc-patio" },
      { ...marca("aloc-limite", "TROCA"), modalidade: "VENDA", ibcEntradaId: "ibc-limite" },
    ];
    estado.containers = [
      container("ibc-out", "aloc-out", {
        custodia: "CLIENTE",
        aptidao: "APTO",
        motivoInaptidao: null,
        trocaEntradaId: "ibc-patio",
      }),
      container("ibc-limite-out", "aloc-limite", {
        custodia: "CLIENTE",
        aptidao: "APTO",
        motivoInaptidao: null,
        motivoBaixa: "VENDA",
        baixaViagemEm: FECHADA,
        trocaEntradaId: "ibc-limite",
      }),
      container("ibc-patio", null, { custodia: "ENTRADA" }),
      container("ibc-limite", null, {
        custodia: "ENTRADA",
        dataLimite: new Date("2026-12-08T00:00:00.000Z"),
      }),
    ];
    estado.prazos.set("aloc-out", new Date("2027-03-01T18:40:00.000Z"));
    estado.entradas = [
      { ...entradaPendente("entrada-patio", "ibc-patio"), origem: "TROCA" },
      { ...entradaPendente("entrada-limite", "ibc-limite"), origem: "TROCA" },
    ];
    const { run } = montar(estado);

    await run();

    const patio = estado.containers.find((item) => item.ibcId === "ibc-patio");
    const limite = estado.containers.find((item) => item.ibcId === "ibc-limite");
    const venda = estado.containers.find((item) => item.ibcId === "ibc-limite-out");
    assert.equal(patio?.custodia, "PATIO");
    assert.equal(patio?.aptidao, "INAPTO");
    assert.equal(patio?.motivoInaptidao, "AGUARDANDO_INSPECAO");
    assert.equal(limite?.custodia, "PATIO");
    assert.equal(limite?.aptidao, "INAPTO");
    assert.equal(limite?.motivoInaptidao, "DATA_LIMITE");
    assert.equal(venda?.custodia, "EM_VIAGEM");
    assert.equal(venda?.motivoBaixa, null);
    assert.equal(venda?.baixaViagemEm, null);
    assert.equal(venda?.trocaEntradaId, null);
    assert.equal(estado.prazos.get("aloc-out"), null);
    assert.deepEqual(estado.entradas, []);
    assert.deepEqual(estado.inspecoes, []);
    assert.equal(estado.marcas[0]?.destino, "TROCA");
  });

  it("apaga stage, dívida, aviso e evento não publicado, mantém a conciliação e aceita fechar de novo", async () => {
    const estado = estadoFechado();
    estado.marcas = [{ ...marca("aloc-1", "FICOU"), modalidade: "EMPRESTIMO" }];
    estado.containers = [container("ibc-1", "aloc-1", {
      custodia: "CLIENTE",
      aptidao: "APTO",
      motivoInaptidao: null,
    })];
    estado.chegaramAMais = 2;
    estado.linhasChegaramAMais = [{ ibcId: null, semIdentificador: true }];
    estado.entradasChegaramAMais = [{ id: "card-1" }, { id: "card-2" }];
    estado.stages = [{ id: "stage-1", ibcCadastradoId: null }];
    estado.saldos = [
      saldo("divida", "DIVIDA", "ibc-1", "exp-1", FECHADA),
      saldo("ajuste-alheio", "AJUSTE", "ibc-outro", "exp-outra", NOW),
    ];
    estado.avisoIds = ["aviso-1"];
    estado.outbox = [
      { id: "out-pendente", publishedAt: null },
      { id: "out-publicado", publishedAt: FECHADA },
    ];
    const marcasAntes = estado.marcas.map((item) => ({ ...item }));
    const { run } = montar(estado);

    await run();

    assert.deepEqual(estado.stages, []);
    assert.deepEqual(estado.saldos.map((item) => item.id), ["ajuste-alheio"]);
    assert.deepEqual(estado.avisoIds, []);
    assert.deepEqual(estado.outbox.map((evento) => evento.id), ["out-publicado"]);
    assert.deepEqual(estado.marcas, marcasAntes);
    assert.deepEqual(estado.entradasChegaramAMais, []);
    assert.equal(estado.chegaramAMais, 2);
    assert.equal(estado.viagemFechadaEm, null);
    assert.equal(estado.viagemFechadaPorId, null);
  });

  it("recusa a entrada concluída do card de Chegaram a mais e não a trata como Troca", async () => {
    const estado = estadoFechado();
    estado.chegaramAMais = 2;
    estado.marcas = [{
      alocacaoIbcId: "aloc-1",
      destino: "RETORNOU",
      modalidade: null,
      numPed: null,
      ibcEntradaId: null,
    }];
    estado.containers = [
      container("ibc-1", "aloc-1"),
      container("ibc-extra", null, { custodia: "PATIO" }),
    ];
    estado.entradas = [{
      id: "entrada-extra",
      ibcId: "ibc-extra",
      status: "CONCLUIDA",
      origem: "CHEGARAM_A_MAIS",
      abertoEm: ABERTO_NESTE_FECHAMENTO,
    }];
    estado.entradasChegaramAMais = [
      { id: "card-aberto", resolucao: null, ibcId: null, entradaPatioIbcId: null },
      { id: "card-abertura", resolucao: "ABERTURA", ibcId: "ibc-extra", entradaPatioIbcId: "entrada-extra" },
    ];
    estado.saldos = [
      saldo("credito-retorno", "CREDITO_RETORNO", "ibc-extra", "exp-1", FECHADA),
      saldo("credito-container", "CREDITO_CONTAINER", "ibc-extra", "exp-1", FECHADA),
    ];
    const { reabrirViagem, run } = montar(estado);

    await assert.rejects(() => run(), recusa("IBC_REABERTURA_ENTRADA_CONCLUIDA", 409));

    assert.equal(reabrirViagem.mock.callCount(), 0);
    assert.equal(estado.viagemFechadaEm, FECHADA);
    assert.equal(estado.chegaramAMais, 2);
    assert.equal(estado.containers.find((item) => item.ibcId === "ibc-extra")?.custodia, "PATIO");
    assert.equal(estado.containers.find((item) => item.ibcId === "ibc-1")?.custodia, "ENTRADA");
    assert.deepEqual(estado.saldos.map((item) => item.id), ["credito-retorno", "credito-container"]);
    assert.deepEqual(estado.entradasChegaramAMais.map((card) => card.id), ["card-aberto", "card-abertura"]);
    assert.equal(estado.marcas[0]?.destino, "RETORNOU");
  });

  it("depois do cancelamento devolve a quantidade, tira o card sem resolução e mantém a marca", async () => {
    const estado = estadoFechado();
    estado.chegaramAMais = 3;
    estado.marcas = [marca("aloc-1")];
    estado.containers = [
      container("ibc-1", "aloc-1"),
      container("ibc-venda", null, { custodia: "PATIO", motivoBaixa: "VENDA" }),
    ];
    estado.encerradaEm.set("aloc-1", FECHADA);
    estado.entradasChegaramAMais = [
      { id: "card-aberto", resolucao: null, ibcId: null, entradaPatioIbcId: null },
      { id: "card-venda", resolucao: "VENDA", ibcId: "ibc-venda", entradaPatioIbcId: null },
    ];
    estado.saldos = [saldo("credito-container", "CREDITO_CONTAINER", "ibc-venda", "exp-1", FECHADA)];
    const marcasAntes = estado.marcas.map((item) => ({ ...item }));
    const { run } = montar(estado);

    await run();

    assert.equal(estado.viagemFechadaEm, null);
    assert.equal(estado.chegaramAMais, 3);
    assert.deepEqual(estado.entradasChegaramAMais.map((card) => card.id), ["card-venda"]);
    assert.deepEqual(estado.saldos.map((item) => item.id), ["credito-container"]);
    assert.deepEqual(estado.marcas, marcasAntes);
    assert.equal(estado.containers.find((item) => item.ibcId === "ibc-1")?.custodia, "EM_VIAGEM");
    assert.equal(estado.containers.find((item) => item.ibcId === "ibc-venda")?.custodia, "PATIO");
  });

  it("recusa o card cadastrado mesmo depois que a entrada foi cancelada", async () => {
    const estado = estadoFechado();
    estado.entradasChegaramAMais = [
      { id: "card-novo", resolucao: "CADASTRO_NOVO", ibcId: "ibc-novo", entradaPatioIbcId: null },
    ];
    const { reabrirViagem, run } = montar(estado);

    await assert.rejects(() => run(), recusa("IBC_REABERTURA_CHEGARAM_A_MAIS_CADASTRADO", 409));

    assert.equal(reabrirViagem.mock.callCount(), 0);
    assert.equal(estado.viagemFechadaEm, FECHADA);
    assert.deepEqual(estado.entradasChegaramAMais.map((card) => card.id), ["card-novo"]);
  });

  it("recusa reabrir quando um Chegaram a mais desta viagem já foi cadastrado como IBC novo", async () => {
    const estado = estadoFechado();
    estado.entradasChegaramAMais = [
      { id: "card-aberto", resolucao: null },
      { id: "card-novo", resolucao: "CADASTRO_NOVO", ibcId: "ibc-novo" },
    ];
    const { reabrirViagem, run } = montar(estado);

    await assert.rejects(() => run(), recusa("IBC_REABERTURA_CHEGARAM_A_MAIS_CADASTRADO", 409));

    assert.equal(reabrirViagem.mock.callCount(), 0);
    assert.equal(estado.viagemFechadaEm, FECHADA);
    assert.deepEqual(
      estado.entradasChegaramAMais.map((card) => card.id),
      ["card-aberto", "card-novo"],
    );
  });

  it("desfaz o ponto de Abertura, devolve o container ao cliente e estorna só o crédito deste ponto", async () => {
    const estado = estadoFechado();
    estado.chegaramAMais = 2;
    estado.marcas = [marca("aloc-1")];
    estado.containers = [
      container("ibc-1", "aloc-1"),
      container("ibc-ab", null, {
        custodia: "ENTRADA",
        alocacaoEncerradaId: "aloc-ab",
      }),
    ];
    estado.encerradaEm.set("aloc-1", FECHADA);
    estado.encerradaEm.set("aloc-ab", NOW);
    estado.entradas = [
      entradaPendente("entrada-1", "ibc-1"),
      { ...entradaPendente("entrada-ab", "ibc-ab"), origem: "CHEGARAM_A_MAIS" },
    ];
    estado.entradasChegaramAMais = [
      { id: "card-aberto", resolucao: null, ibcId: null, entradaPatioIbcId: null },
      { id: "card-ab", resolucao: "ABERTURA", ibcId: "ibc-ab", entradaPatioIbcId: "entrada-ab" },
    ];
    estado.saldos = [
      saldo("credito-anterior", "CREDITO_RETORNO", "ibc-ab", "exp-outra", ABERTO_VIAGEM_ANTERIOR),
      saldo("credito-do-ponto", "CREDITO_RETORNO", "ibc-ab", "exp-divida", NOW),
    ];
    const marcasAntes = estado.marcas.map((item) => ({ ...item }));
    const { run } = montar(estado);

    await run();

    const abertura = estado.containers.find((item) => item.ibcId === "ibc-ab");
    assert.equal(abertura?.custodia, "CLIENTE");
    assert.equal(abertura?.motivoBaixa, null);
    assert.equal(estado.encerradaEm.get("aloc-ab"), null);
    assert.deepEqual(estado.entradas.map((entrada) => entrada.id), []);
    assert.deepEqual(estado.entradasChegaramAMais, []);
    assert.deepEqual(estado.saldos.map((item) => item.id), ["credito-anterior"]);
    assert.equal(estado.containers.find((item) => item.ibcId === "ibc-1")?.custodia, "EM_VIAGEM");
    assert.deepEqual(estado.marcas, marcasAntes);
    assert.equal(estado.chegaramAMais, 2);
    assert.equal(estado.viagemFechadaEm, null);
  });

  it("desfaz o ponto de Venda, restaura a baixa e estorna só o crédito desta expedição", async () => {
    const estado = estadoFechado();
    estado.chegaramAMais = 2;
    estado.marcas = [marca("aloc-1")];
    estado.containers = [
      container("ibc-1", "aloc-1"),
      container("ibc-venda", null, {
        custodia: "ENTRADA",
        motivoBaixa: null,
        alocacaoEncerradaId: "aloc-venda",
      }),
    ];
    estado.encerradaEm.set("aloc-venda", NOW);
    estado.entradas = [
      entradaPendente("entrada-1", "ibc-1"),
      { ...entradaPendente("entrada-venda", "ibc-venda"), origem: "CHEGARAM_A_MAIS" },
    ];
    estado.entradasChegaramAMais = [
      { id: "card-aberto", resolucao: null, ibcId: null, entradaPatioIbcId: null },
      { id: "card-venda", resolucao: "VENDA", ibcId: "ibc-venda", entradaPatioIbcId: "entrada-venda" },
    ];
    estado.saldos = [
      saldo("credito-outro", "CREDITO_CONTAINER", "ibc-venda", "exp-outra", ABERTO_VIAGEM_ANTERIOR),
      saldo("credito-do-ponto", "CREDITO_CONTAINER", "ibc-venda", "exp-1", NOW),
    ];
    const marcasAntes = estado.marcas.map((item) => ({ ...item }));
    const { run } = montar(estado);

    await run();

    const venda = estado.containers.find((item) => item.ibcId === "ibc-venda");
    assert.equal(venda?.custodia, "CLIENTE");
    assert.equal(venda?.motivoBaixa, "VENDA");
    assert.equal(venda?.baixaViagemEm, null);
    assert.equal(estado.encerradaEm.get("aloc-venda"), NOW);
    assert.deepEqual(estado.entradas, []);
    assert.deepEqual(estado.entradasChegaramAMais, []);
    assert.deepEqual(estado.saldos.map((item) => item.id), ["credito-outro"]);
    assert.deepEqual(estado.marcas, marcasAntes);
    assert.equal(estado.chegaramAMais, 2);
    assert.equal(estado.viagemFechadaEm, null);
  });

  it("recusa stage já cadastrado, custódia divergente ou saldo posterior e não grava", async () => {
    const stage = estadoRetornou();
    stage.stages = [{ id: "stage-1", ibcCadastradoId: "ibc-novo" }];
    const stageRun = montar(stage);
    await assert.rejects(() => stageRun.run(), recusa("IBC_REABERTURA_STAGE_CADASTRADO", 409));
    assert.equal(stageRun.reabrirViagem.mock.callCount(), 0);
    assert.equal(stage.viagemFechadaEm, FECHADA);
    assert.equal(stage.stages[0]?.ibcCadastradoId, "ibc-novo");

    const custodiaVolta = estadoRetornou();
    custodiaVolta.containers[0] = container("ibc-1", "aloc-1", { custodia: "PATIO" });
    const voltaRun = montar(custodiaVolta);
    await assert.rejects(() => voltaRun.run(), recusa("IBC_REABERTURA_ESTADO_DIVERGENTE", 409));
    assert.equal(voltaRun.reabrirViagem.mock.callCount(), 0);
    assert.equal(custodiaVolta.containers[0]?.custodia, "PATIO");
    assert.equal(custodiaVolta.entradas[0]?.status, "PENDENTE");

    const custodiaFicou = estadoFechado();
    custodiaFicou.marcas = [marca("aloc-1", "FICOU")];
    custodiaFicou.containers = [container("ibc-1", "aloc-1", {
      custodia: "EM_VIAGEM",
      motivoBaixa: "VENDA",
      baixaViagemEm: FECHADA,
    })];
    const ficouRun = montar(custodiaFicou);
    await assert.rejects(() => ficouRun.run(), recusa("IBC_REABERTURA_ESTADO_DIVERGENTE", 409));
    assert.equal(ficouRun.reabrirViagem.mock.callCount(), 0);
    assert.equal(custodiaFicou.containers[0]?.motivoBaixa, "VENDA");
    assert.equal(custodiaFicou.containers[0]?.baixaViagemEm, FECHADA);

    const posterior = estadoFechado();
    posterior.marcas = [{ ...marca("aloc-1", "FICOU"), modalidade: "EMPRESTIMO" }];
    posterior.containers = [container("ibc-1", "aloc-1", {
      custodia: "CLIENTE",
      aptidao: "APTO",
      motivoInaptidao: null,
    })];
    posterior.saldos = [
      saldo("divida", "DIVIDA", "ibc-1", "exp-1", new Date(FECHADA.getTime() + 30_000)),
      saldo("ajuste", "AJUSTE", "ibc-1", null, new Date(FECHADA.getTime() + 1_000)),
    ];
    const posteriorRun = montar(posterior);
    await assert.rejects(() => posteriorRun.run(), recusa("IBC_REABERTURA_SALDO_POSTERIOR", 409));
    assert.equal(posteriorRun.reabrirViagem.mock.callCount(), 0);
    assert.deepEqual(posterior.saldos.map((item) => item.id), ["divida", "ajuste"]);
    assert.equal(posterior.containers[0]?.custodia, "CLIENTE");
    assert.equal(posterior.viagemFechadaEm, FECHADA);
  });

  it("recusa a entrada concluída deste fechamento antes do stage, da custódia e do saldo", async () => {
    const estado = estadoFechado();
    estado.marcas = [{
      ...marca("aloc-out", "TROCA"),
      classificacaoTroca: "REALIZADA",
      ibcVoltouId: "ibc-in",
    }];
    estado.containers = [
      container("ibc-out", "aloc-out", { custodia: "PATIO", trocaEntradaId: "ibc-in" }),
      container("ibc-in", null, { custodia: "PATIO" }),
    ];
    estado.entradas = [{
      id: "entrada-in",
      ibcId: "ibc-in",
      status: "CONCLUIDA",
      origem: "RETORNO",
      abertoEm: ABERTO_NESTE_FECHAMENTO,
    }];
    estado.stages = [{ id: "stage-1", ibcCadastradoId: "ibc-novo" }];
    estado.saldos = [
      saldo("divida", "DIVIDA", "ibc-out", "exp-1", FECHADA),
      saldo("ajuste", "AJUSTE", "ibc-out", null, NOW),
    ];
    const { reabrirViagem, run } = montar(estado);

    await assert.rejects(() => run(), recusa("IBC_REABERTURA_ENTRADA_CONCLUIDA", 409));

    assert.equal(reabrirViagem.mock.callCount(), 0);
    assert.equal(estado.viagemFechadaEm, FECHADA);
    assert.equal(estado.containers[0]?.custodia, "PATIO");
    assert.equal(estado.stages[0]?.ibcCadastradoId, "ibc-novo");
    assert.deepEqual(estado.saldos.map((item) => item.id), ["divida", "ajuste"]);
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

  it("apaga o crédito de retorno do instante do fechamento, mantém o de expedição anterior e recusa movimento posterior", async () => {
    const sucesso = estadoFechado();
    sucesso.chegaramAMais = 1;
    sucesso.linhasChegaramAMais = [{ ibcId: "ibc-ex", semIdentificador: false }];
    sucesso.containers = [container("ibc-ex", null, {
      custodia: "ENTRADA",
      alocacaoEncerradaId: "aloc-ex",
    })];
    sucesso.encerradaEm.set("aloc-ex", FECHADA);
    sucesso.entradas = [entradaPendente("entrada-ex", "ibc-ex")];
    sucesso.saldos = [
      saldo("credito-antigo", "CREDITO_RETORNO", "ibc-ex", "exp-antiga", ABERTO_VIAGEM_ANTERIOR),
      saldo("credito-deste", "CREDITO_RETORNO", "ibc-ex", "exp-antiga", FECHADA),
    ];
    await montar(sucesso).run();
    assert.deepEqual(sucesso.saldos.map((item) => item.id), ["credito-antigo"]);
    assert.equal(sucesso.containers[0]?.custodia, "CLIENTE");

    const posterior = estadoFechado();
    posterior.chegaramAMais = 1;
    posterior.linhasChegaramAMais = [{ ibcId: "ibc-ex", semIdentificador: false }];
    posterior.containers = [container("ibc-ex", null, {
      custodia: "ENTRADA",
      alocacaoEncerradaId: "aloc-ex",
    })];
    posterior.encerradaEm.set("aloc-ex", FECHADA);
    posterior.entradas = [entradaPendente("entrada-ex", "ibc-ex")];
    posterior.saldos = [
      saldo("credito-antigo", "CREDITO_RETORNO", "ibc-ex", "exp-antiga", ABERTO_VIAGEM_ANTERIOR),
      saldo("credito-depois", "CREDITO_RETORNO", "ibc-ex", "exp-antiga", new Date(FECHADA.getTime() + 30_000)),
    ];
    const posteriorRun = montar(posterior);
    await assert.rejects(() => posteriorRun.run(), recusa("IBC_REABERTURA_SALDO_POSTERIOR", 409));
    assert.equal(posteriorRun.reabrirViagem.mock.callCount(), 0);
    assert.deepEqual(posterior.saldos.map((item) => item.id), ["credito-antigo", "credito-depois"]);
    assert.equal(posterior.viagemFechadaEm, FECHADA);
    assert.equal(posterior.containers[0]?.custodia, "ENTRADA");
  });

  it("recusa carga existente sem expedição como viagem não fechada e não grava", async () => {
    const reabrirViagem = mock.fn(async () => undefined);
    await assert.rejects(
      () => new ReabrirViagemIbcUseCase(
        {
          getCargaByCodCar: async () => ({
            id: "carga-1",
            codCar: 202,
            destino: "Blumenau",
            situacao: "FECHADA",
            previsaoSaida: FECHADA,
          }),
          listPedidosIbcByCargaId: async () => [pedido()],
        } as unknown as IIbcExpedicaoRepository,
        {
          findPorCarga: async () => null,
          reabrirViagem,
        } as unknown as IIbcConciliacaoRepository,
        () => NOW,
      ).execute({ codCar: 202, actorRole: Role.ADMIN }),
      recusa("IBC_VIAGEM_NAO_FECHADA", 409),
    );
    assert.equal(reabrirViagem.mock.callCount(), 0);
  });

  it("recusa container ausente da custódia deste fechamento como estado divergente e não grava", async () => {
    const retornou = estadoRetornou();
    retornou.containers = [];
    const retornouRun = montar(retornou);
    await assert.rejects(() => retornouRun.run(), recusa("IBC_REABERTURA_ESTADO_DIVERGENTE", 409));
    assert.equal(retornouRun.reabrirViagem.mock.callCount(), 0);
    assert.equal(retornou.viagemFechadaEm, FECHADA);
    assert.equal(retornou.entradas[0]?.status, "PENDENTE");

    const inbound = estadoFechado();
    inbound.marcas = [{
      ...marca("aloc-out", "TROCA"),
      modalidade: "EMPRESTIMO",
      classificacaoTroca: "REALIZADA",
      ibcVoltouId: "ibc-in",
    }];
    inbound.containers = [container("ibc-out", "aloc-out", {
      custodia: "CLIENTE",
      aptidao: "APTO",
      motivoInaptidao: null,
    })];
    inbound.entradas = [entradaPendente("entrada-in", "ibc-in")];
    const inboundRun = montar(inbound);
    await assert.rejects(() => inboundRun.run(), recusa("IBC_REABERTURA_ESTADO_DIVERGENTE", 409));
    assert.equal(inboundRun.reabrirViagem.mock.callCount(), 0);
    assert.equal(inbound.viagemFechadaEm, FECHADA);
    assert.equal(inbound.containers[0]?.custodia, "CLIENTE");
  });

  it("recusa LOGISTICA e os demais papéis sem gravar", async () => {
    for (const actorRole of [Role.LOGISTICA, Role.USER, Role.VENDAS, Role.MOTORISTA]) {
      const reabrirViagem = mock.fn(async () => undefined);
      await assert.rejects(
        () => new ReabrirViagemIbcUseCase(
          {} as IIbcExpedicaoRepository,
          { reabrirViagem } as unknown as IIbcConciliacaoRepository,
        ).execute({ codCar: 202, actorRole }),
        recusa("IBC_VIAGEM_REABERTURA_FORBIDDEN", 403),
      );
      assert.equal(reabrirViagem.mock.callCount(), 0);
    }
  });
});
