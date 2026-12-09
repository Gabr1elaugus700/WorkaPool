import { describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import { Role } from "@prisma/client";
import { planejarFechamentoViagem } from "../../../../../src/features/ibc/services/planejarFechamentoViagem";
import { FecharViagemIbcUseCase } from "../../../../../src/features/ibc/useCases/FecharViagemIbc.use-case";
import { IIbcExpedicaoRepository } from "../../../../../src/features/ibc/repositories/IIbcExpedicaoRepository";
import { FecharViagemComando, IIbcConciliacaoRepository } from "../../../../../src/features/ibc/repositories/IbcConciliacaoRepository";
import type { IIbcSaldoRepository } from "../../../../../src/features/ibc/repositories/IbcSaldoRepository";
import { AbrirEntradaPatioUseCase } from "../../../../../src/features/ibc/useCases/AbrirEntradaPatio.use-case";
import { AppError } from "../../../../../src/utils/AppError";
import { MarcaConciliacaoSalva } from "../../../../../src/features/ibc/repositories/IbcConciliacaoRepository";
import { GruposConfiguradosLookup } from "../../../../../src/features/ibc/services/carregarCompatibilidadeDePedidos";
import { AlocacaoIbcRecord, CargaExpedicaoRef, CargaPedidoIbcSnapshot, IbcParaCompatibilidade } from "../../../../../src/features/ibc/types/IbcExpedicao.types";
import { IbcConciliacaoHttpSchemas } from "../../../../../src/features/ibc/http/schemas/IbcConciliacaoSchema";

const NOW = new Date("2026-10-13T15:00:00.000Z");
const VENCE = "2027-01-11T15:00:00.000Z";

const pedido = (over: Partial<CargaPedidoIbcSnapshot> = {}): CargaPedidoIbcSnapshot => ({
  numPed: "10",
  codCli: "B",
  cliente: "Beta",
  quantidadeEsperadaTotal: 2,
  quantidadeEsperadaVenda: 2,
  quantidadeEsperadaEmprestimo: 0,
  ibcInvalido: false,
  posCar: 1,
  gruposCodigo: [],
  ...over,
});

const emprestimo = (numPed = "20"): CargaPedidoIbcSnapshot => pedido({
  numPed,
  codCli: "C",
  cliente: "Gama",
  quantidadeEsperadaTotal: 1,
  quantidadeEsperadaVenda: 0,
  quantidadeEsperadaEmprestimo: 1,
  posCar: 2,
});

const alocacao = (id: string, identificador: string, numPed: string | null = null): AlocacaoIbcRecord => ({
  id,
  ibcId: `ibc-${id}`,
  cargaId: "carga-1",
  numPed,
  alocadoPorId: "almox-1",
  alocadoEm: NOW,
  expedicaoIbcId: "exp-1",
  identificador,
});

const marca = (
  over: Partial<MarcaConciliacaoSalva> & Pick<MarcaConciliacaoSalva, "alocacaoIbcId" | "destino">,
): MarcaConciliacaoSalva => ({
  modalidade: null,
  numPed: "10",
  ibcEntradaId: null,
  ...over,
});

const hasCode = (code: string) => (error: unknown) => {
  assert.ok(error instanceof AppError);
  assert.equal(error.code, code);
  return true;
};

function plano(input: {
  alocacoes: AlocacaoIbcRecord[];
  pedidos: CargaPedidoIbcSnapshot[];
  marcas: MarcaConciliacaoSalva[];
  confirmacoes?: readonly string[];
  ibcsNoCiclo?: Parameters<typeof planejarFechamentoViagem>[0]["ibcsNoCiclo"];
  expedicaoIbcId?: string;
  codCar?: number;
}) {
  return planejarFechamentoViagem({ now: NOW, ...input });
}

describe("planejarFechamentoViagem", () => {
  it("exige destino em todo container da carga", () => {
    assert.throws(
      () => plano({
        alocacoes: [alocacao("a1", "H1")],
        pedidos: [pedido({ quantidadeEsperadaTotal: 1, quantidadeEsperadaVenda: 1 })],
        marcas: [],
      }),
      hasCode("IBC_VIAGEM_INCOMPLETA"),
    );
  });

  it("fecha 2/2 sem confirmação e recusa 1/2 ou 3/2 até o pedido confirmar", () => {
    const dois = [alocacao("a1", "H1"), alocacao("a2", "H2")];
    const marcasDois = [marca({ alocacaoIbcId: "a1", destino: "FICOU" }), marca({ alocacaoIbcId: "a2", destino: "FICOU" })];
    const fechado = plano({ alocacoes: dois, pedidos: [pedido()], marcas: marcasDois });
    assert.equal(fechado.efeitos.length, 2);
    assert.equal(fechado.ficaram.every((item) => item.numPed === "10"), true);

    const um = plano.bind(null, {
      alocacoes: [alocacao("a1", "H1")],
      pedidos: [pedido()],
      marcas: [marca({ alocacaoIbcId: "a1", destino: "FICOU" })],
    });
    assert.throws(um, (error: unknown) => {
      assert.ok(error instanceof AppError);
      assert.equal(error.code, "IBC_DIVERGENCIA_PEDIDO");
      assert.deepEqual(error.details, {
        divergencias: [{ numPed: "10", quantidadeEsperada: 2, quantidadeApontada: 1 }],
      });
      return true;
    });
    const confirmado = plano({
      alocacoes: [alocacao("a1", "H1")],
      pedidos: [pedido()],
      marcas: [marca({ alocacaoIbcId: "a1", destino: "FICOU" })],
      confirmacoes: ["10"],
    });
    assert.equal(confirmado.efeitos.length, 1);

    const tresAloc = [alocacao("a1", "H1"), alocacao("a2", "H2"), alocacao("a3", "H3")];
    const tresMarcas = tresAloc.map((item) => marca({ alocacaoIbcId: item.id, destino: "FICOU" }));
    assert.throws(
      () => plano({ alocacoes: tresAloc, pedidos: [pedido()], marcas: tresMarcas }),
      (error: unknown) => {
        assert.ok(error instanceof AppError);
        assert.equal(error.code, "IBC_DIVERGENCIA_PEDIDO");
        assert.deepEqual(error.details, {
          divergencias: [{ numPed: "10", quantidadeEsperada: 2, quantidadeApontada: 3 }],
        });
        return true;
      },
    );
    const tresConfirmados = plano({
      alocacoes: tresAloc,
      pedidos: [pedido()],
      marcas: tresMarcas,
      confirmacoes: ["10"],
    });
    assert.equal(tresConfirmados.efeitos.length, 3);
  });

  it("não derruba o pedido que já bate quando outro diverge", () => {
    const pedidos = [pedido(), emprestimo()];
    const alocs = [alocacao("a1", "H1"), alocacao("b1", "H2")];
    const marcas = [
      marca({ alocacaoIbcId: "a1", destino: "FICOU", numPed: "10" }),
      marca({ alocacaoIbcId: "b1", destino: "FICOU", numPed: "20" }),
    ];
    assert.throws(
      () => plano({ alocacoes: alocs, pedidos, marcas }),
      (error: unknown) => {
        assert.ok(error instanceof AppError);
        assert.equal(error.code, "IBC_DIVERGENCIA_PEDIDO");
        assert.deepEqual(error.details, {
          divergencias: [{ numPed: "10", quantidadeEsperada: 2, quantidadeApontada: 1 }],
        });
        return true;
      },
    );
    const fechado = plano({ alocacoes: alocs, pedidos, marcas, confirmacoes: ["10"] });
    assert.deepEqual(fechado.ficaram.map((item) => item.numPed), ["10", "20"]);
    assert.equal(fechado.efeitos.find((efeito) => efeito.alocacaoIbcId === "b1")?.motivoBaixa, null);
  });

  it("recusa ficou ou troca sem pedido elegível e ignora pedido misto na conta", () => {
    const misto = pedido({
      numPed: "30",
      quantidadeEsperadaTotal: 2,
      quantidadeEsperadaVenda: 1,
      quantidadeEsperadaEmprestimo: 1,
      posCar: 3,
    });
    assert.throws(
      () => plano({
        alocacoes: [alocacao("a1", "H1")],
        pedidos: [pedido({ quantidadeEsperadaTotal: 1, quantidadeEsperadaVenda: 1 })],
        marcas: [marca({ alocacaoIbcId: "a1", destino: "FICOU", numPed: null })],
      }),
      hasCode("IBC_CONCILIACAO_PEDIDO"),
    );
    assert.throws(
      () => plano({
        alocacoes: [alocacao("a1", "H1")],
        pedidos: [misto, pedido({ quantidadeEsperadaTotal: 1, quantidadeEsperadaVenda: 1 })],
        marcas: [marca({ alocacaoIbcId: "a1", destino: "TROCA", numPed: "30", ibcEntradaId: "ibc-in" })],
      }),
      hasCode("IBC_CONCILIACAO_PEDIDO"),
    );
    const soElegivel = plano({
      alocacoes: [alocacao("a1", "H1")],
      pedidos: [misto, pedido({ quantidadeEsperadaTotal: 1, quantidadeEsperadaVenda: 1 })],
      marcas: [marca({ alocacaoIbcId: "a1", destino: "FICOU" })],
    });
    assert.equal(soElegivel.efeitos.length, 1);
  });

  it("aplica baixa sem prazo no incluso e 90 dias no empréstimo", () => {
    const fechado = plano({
      alocacoes: [alocacao("venda", "H1", "99"), alocacao("emp", "H2")],
      pedidos: [pedido({ quantidadeEsperadaTotal: 1, quantidadeEsperadaVenda: 1 }), emprestimo()],
      marcas: [
        marca({ alocacaoIbcId: "venda", destino: "FICOU", modalidade: "EMPRESTIMO", numPed: "10" }),
        marca({ alocacaoIbcId: "emp", destino: "FICOU", modalidade: "VENDA", numPed: "20" }),
      ],
    });
    const porId = new Map(fechado.efeitos.map((efeito) => [efeito.alocacaoIbcId, efeito]));
    assert.equal(porId.get("venda")?.custodia, "CLIENTE");
    assert.equal(porId.get("venda")?.motivoBaixa, "VENDA");
    assert.equal(porId.get("venda")?.emprestimoVenceEm, null);
    assert.equal(porId.get("venda")?.encerrarAlocacao, false);
    assert.equal(porId.get("emp")?.motivoBaixa, null);
    assert.equal(porId.get("emp")?.custodia, "CLIENTE");
    assert.equal(porId.get("emp")?.encerrarAlocacao, false);
    assert.equal(porId.get("emp")?.emprestimoVenceEm?.toISOString(), VENCE);
    assert.deepEqual(fechado.ficaram.map((item) => ({ numPed: item.numPed, modalidade: item.modalidade })), [
      { numPed: "10", modalidade: "VENDA" },
      { numPed: "20", modalidade: "EMPRESTIMO" },
    ]);
  });

  it("devolve o container sem cliente e aplica a regra do pedido no que ficou na troca", () => {
    const pedidos = [emprestimo()];
    const fechado = plano({
      alocacoes: [alocacao("ret", "H1"), alocacao("troca-emp", "H3")],
      pedidos,
      marcas: [
        marca({ alocacaoIbcId: "ret", destino: "RETORNOU", numPed: null }),
        marca({ alocacaoIbcId: "troca-emp", destino: "TROCA", numPed: "20", ibcEntradaId: "ibc-in-emp" }),
      ],
    });
    const porId = new Map(fechado.efeitos.map((efeito) => [efeito.alocacaoIbcId, efeito]));
    assert.equal(porId.get("ret")?.custodia, null);
    assert.equal(porId.get("ret")?.encerrarAlocacao, true);
    assert.equal(porId.get("troca-emp")?.motivoBaixa, null);
    assert.equal(porId.get("troca-emp")?.emprestimoVenceEm?.toISOString(), VENCE);
    assert.equal(porId.get("troca-emp")?.encerrarAlocacao, false);
    assert.equal(porId.get("troca-emp")?.trocaEntradaId, "ibc-in-emp");
    assert.deepEqual(fechado.entradas, [
      { ibcId: "ibc-ret", origem: "RETORNO" },
      { ibcId: "ibc-in-emp", origem: "TROCA" },
    ]);
    assert.deepEqual(fechado.ficaram.map((item) => item.identificador), ["H3"]);
    assert.equal(fechado.ficaram.some((item) => item.identificador === "H1"), false);
  });

  it("recusa troca sem classificação", () => {
    assert.throws(
      () => plano({
        alocacoes: [alocacao("troca", "H4")],
        pedidos: [emprestimo("10")],
        marcas: [marca({ alocacaoIbcId: "troca", destino: "TROCA", numPed: "10", ibcEntradaId: null })],
      }),
      hasCode("IBC_TROCA_SEM_CLASSIFICACAO"),
    );
  });

  const voltou = {
    id: "ibc-10",
    identificador: "10",
    custodia: "CLIENTE" as const,
    motivoBaixa: null,
    alocacaoAbertaId: "aloc-antiga",
    dividaAberta: {
      expedicaoIbcId: "exp-antiga",
      codRep: 7,
      codCli: "B",
      cliente: "Beta",
      numPed: "9",
      identificador: "10",
      codCar: 100,
    },
    codRepSaida: 7,
    codCliSaida: "B",
    clienteSaida: "Beta",
    numPedSaida: "9",
  };

  it("fecha a abertura de quem voltou e abre a dívida de quem ficou, sem stage", () => {
    const fechado = plano({
      alocacoes: [alocacao("trinta", "30")],
      pedidos: [emprestimo("10")],
      marcas: [marca({
        alocacaoIbcId: "trinta",
        destino: "TROCA",
        numPed: "10",
        classificacaoTroca: "REALIZADA",
        ibcVoltouId: "ibc-10",
      })],
      ibcsNoCiclo: [voltou],
    });
    assert.equal(fechado.stages.length, 0);
    assert.deepEqual(fechado.entradas, [{ ibcId: "ibc-10", origem: "RETORNO", aceitarCustodiaCliente: true }]);
    assert.equal(fechado.efeitos[0]?.ibcId, "ibc-trinta");
    assert.equal(fechado.efeitos[0]?.custodia, "CLIENTE");
    assert.equal(fechado.efeitos[0]?.motivoBaixa, null);
    assert.equal(fechado.efeitos[0]?.trocaEntradaId, "ibc-10");
    assert.equal(fechado.efeitos[0]?.emprestimoVenceEm?.toISOString(), VENCE);
    assert.equal(fechado.ficaram[0]?.modalidade, "EMPRESTIMO");
    assert.equal(fechado.abatimentos[0]?.creditoRetorno?.tipo, "CREDITO_RETORNO");
    assert.equal(fechado.abatimentos[0]?.creditoRetorno?.ibcId, "ibc-10");
    assert.equal(fechado.abatimentos[0]?.creditoRetorno?.expedicaoIbcId, "exp-antiga");
    assert.equal(fechado.creditosContainer.length, 0);
  });

  it("trata o identificador da própria linha como retorno, não como troca", () => {
    assert.throws(
      () => plano({
        alocacoes: [alocacao("trinta", "30")],
        pedidos: [emprestimo("10")],
        marcas: [marca({
          alocacaoIbcId: "trinta",
          destino: "TROCA",
          numPed: "10",
          classificacaoTroca: "REALIZADA",
          ibcVoltouId: "ibc-trinta",
        })],
        ibcsNoCiclo: [{ ...voltou, id: "ibc-trinta", identificador: "30" }],
      }),
      hasCode("IBC_TROCA_E_RETORNO"),
    );
  });

  it("abre duas dívidas quando dois containers ficam no mesmo cliente", () => {
    const fechado = plano({
      alocacoes: [alocacao("a", "31"), alocacao("b", "32")],
      pedidos: [pedido({
        quantidadeEsperadaTotal: 2,
        quantidadeEsperadaVenda: 0,
        quantidadeEsperadaEmprestimo: 2,
      })],
      marcas: [
        marca({ alocacaoIbcId: "a", destino: "TROCA", numPed: "10", classificacaoTroca: "FUTURA" }),
        marca({ alocacaoIbcId: "b", destino: "TROCA", numPed: "10", classificacaoTroca: "FUTURA" }),
      ],
    });
    assert.equal(fechado.ficaram.length, 2);
    assert.equal(fechado.efeitos.every((efeito) => efeito.motivoBaixa == null && efeito.emprestimoVenceEm?.toISOString() === VENCE), true);
    assert.deepEqual(fechado.efeitos.map((efeito) => efeito.ibcId), ["ibc-a", "ibc-b"]);
    assert.equal(fechado.stages.length, 0);
  });

  it("recusa troca realizada e troca futura no pedido incluso", () => {
    const pedidos = [pedido({ quantidadeEsperadaTotal: 1, quantidadeEsperadaVenda: 1 })];
    assert.throws(
      () => plano({
        alocacoes: [alocacao("futura", "40")],
        pedidos,
        marcas: [marca({ alocacaoIbcId: "futura", destino: "TROCA", numPed: "10", classificacaoTroca: "FUTURA" })],
      }),
      hasCode("IBC_INCLUSO_SEM_TROCA"),
    );
    assert.throws(
      () => plano({
        alocacoes: [alocacao("feita", "42")],
        pedidos,
        marcas: [marca({
          alocacaoIbcId: "feita",
          destino: "TROCA",
          numPed: "10",
          classificacaoTroca: "REALIZADA",
          ibcVoltouId: "ibc-10",
        })],
        ibcsNoCiclo: [voltou],
      }),
      hasCode("IBC_INCLUSO_SEM_TROCA"),
    );
    assert.throws(
      () => plano({
        alocacoes: [alocacao("legada", "43")],
        pedidos,
        marcas: [marca({ alocacaoIbcId: "legada", destino: "TROCA", numPed: "10", ibcEntradaId: "ibc-in" })],
      }),
      hasCode("IBC_INCLUSO_SEM_TROCA"),
    );
  });

  it("cria stage e dívida quando o empréstimo volta sem identificador", () => {
    const fechado = plano({
      alocacoes: [alocacao("troca", "30")],
      pedidos: [emprestimo("10")],
      marcas: [marca({ alocacaoIbcId: "troca", destino: "TROCA", numPed: "10", classificacaoTroca: "SEM_IDENTIFICADOR" })],
    });
    assert.equal(fechado.entradas.length, 0);
    assert.equal(fechado.efeitos[0]?.motivoBaixa, null);
    assert.equal(fechado.efeitos[0]?.emprestimoVenceEm?.toISOString(), VENCE);
    assert.deepEqual(fechado.stages, [{
      alocacaoIbcId: "troca",
      ibcId: "ibc-troca",
      numPed: "10",
      codCli: "C",
      cliente: "Gama",
      identificadorFicou: "30",
      origem: "TROCA",
    }]);
  });

  it("abre stage sem dívida quando o incluso volta sem identificador", () => {
    const fechado = plano({
      alocacoes: [alocacao("troca", "30")],
      pedidos: [pedido({ quantidadeEsperadaTotal: 1, quantidadeEsperadaVenda: 1 })],
      marcas: [marca({ alocacaoIbcId: "troca", destino: "TROCA", numPed: "10", classificacaoTroca: "SEM_IDENTIFICADOR" })],
    });
    assert.equal(fechado.entradas.length, 0);
    assert.equal(fechado.efeitos[0]?.custodia, "CLIENTE");
    assert.equal(fechado.efeitos[0]?.motivoBaixa, "VENDA");
    assert.equal(fechado.efeitos[0]?.emprestimoVenceEm, null);
    assert.equal(fechado.ficaram[0]?.modalidade, "VENDA");
    assert.deepEqual(fechado.stages, [{
      alocacaoIbcId: "troca",
      ibcId: "ibc-troca",
      numPed: "10",
      codCli: "B",
      cliente: "Beta",
      identificadorFicou: "30",
      origem: "TROCA",
    }]);
  });

  it("não abre stage, abatimento nem crédito de container para Chegaram a mais", () => {
    const fechado = plano({
      alocacoes: [alocacao("ficou", "30")],
      pedidos: [pedido({ quantidadeEsperadaTotal: 1, quantidadeEsperadaVenda: 1 })],
      marcas: [marca({ alocacaoIbcId: "ficou", destino: "FICOU", numPed: "10" })],
      ibcsNoCiclo: [voltou],
    });
    assert.equal(fechado.ficaram[0]?.modalidade, "VENDA");
    assert.equal(fechado.stages.length, 0);
    assert.equal(fechado.abatimentos.length, 0);
    assert.equal(fechado.creditosContainer.length, 0);
    assert.equal(fechado.entradas.length, 0);
  });

  it("não deixa a dívida em aberto impedir o fechamento", () => {
    const fechado = plano({
      alocacoes: [alocacao("futura", "40")],
      pedidos: [emprestimo("10")],
      marcas: [marca({ alocacaoIbcId: "futura", destino: "TROCA", numPed: "10", classificacaoTroca: "FUTURA" })],
    });
    assert.equal(fechado.ficaram[0]?.modalidade, "EMPRESTIMO");
    assert.equal(fechado.efeitos.length, 1);
  });
});

const carga = {
  id: "carga-1",
  codCar: 202,
  destino: "Blumenau",
  situacao: "FECHADA",
  previsaoSaida: NOW,
} satisfies CargaExpedicaoRef;

function expedicoes(
  pedidos: CargaPedidoIbcSnapshot[],
  alocacoes: AlocacaoIbcRecord[],
  ibcs?: IbcParaCompatibilidade[],
): IIbcExpedicaoRepository {
  return {
    getCargaByCodCar: async () => carga,
    listPedidosIbcByCargaId: async () => pedidos,
    listAlocacoesByCargaId: async () => alocacoes,
    listCompatibilidadePorIds: async (ids: readonly string[]) =>
      [...ids].map((id) => {
        const informado = ibcs?.find((ibc) => ibc.id === id);
        if (informado) return informado;
        const item = alocacoes.find((row) => row.ibcId === id);
        return { id, identificador: item?.identificador ?? id, universal: true, grupoCodigo: null };
      }),
  } as unknown as IIbcExpedicaoRepository;
}

describe("FecharViagemIbcUseCase", () => {
  it("abre a entrada do retorno na mesma transação", async () => {
    const marcaRetorno = marca({ alocacaoIbcId: "ret", destino: "RETORNOU", numPed: null });
    let abriu = false;
    const fecharViagem = mock.fn(async (cmd: FecharViagemComando, abrir: () => Promise<void>) => {
      assert.equal(cmd.efeitos[0]?.encerrarAlocacao, true);
      assert.equal(cmd.efeitos[0]?.custodia, null);
      await abrir();
      abriu = true;
    });
    const execute = mock.fn(async () => ({ id: "entrada-1" }));
    const conciliacoes = {
      findPorCarga: async () => ({ id: "exp-1", viagemFechadaEm: null, viagemFechadaPorId: null, chegaramAMais: 0 }),
      listChegaramAMais: async () => [],
      listIbcsNoCiclo: async () => [],
      listMarcas: async () => [marcaRetorno],
      fecharViagem,
    } as unknown as IIbcConciliacaoRepository;
    const result = await new FecharViagemIbcUseCase(
      expedicoes([pedido({ quantidadeEsperadaTotal: 1, quantidadeEsperadaVenda: 1 })], [alocacao("ret", "H3")]),
      conciliacoes,
      { execute } as unknown as AbrirEntradaPatioUseCase,
      () => NOW,
    ).execute({ codCar: 202, actorRole: Role.ADMIN, actorId: "almox-1", confirmacoes: ["10"] });
    assert.equal(abriu, true);
    assert.equal(execute.mock.callCount(), 1);
    assert.deepEqual(execute.mock.calls[0]?.arguments[0], {
      actorRole: Role.ADMIN,
      actorId: "almox-1",
      ibcId: "ibc-ret",
      origem: "RETORNO",
    });
    assert.equal(result.viagemFechadaEm, NOW);
  });

  it("grava o inteiro e abre N cards anônimos sem stage nem abatimento de Chegaram a mais", async () => {
    const fecharViagem = mock.fn(async (cmd: FecharViagemComando, abrir: () => Promise<void>) => {
      assert.equal(cmd.chegaramAMais, 3);
      assert.equal(cmd.stages.some((stage) => stage.origem === "CHEGARAM_A_MAIS"), false);
      assert.equal(cmd.abatimentos.length, 0);
      assert.equal(cmd.stages.filter((stage) => stage.origem === "TROCA").length, 0);
      await abrir();
    });
    const execute = mock.fn(async () => ({ id: "entrada-retorno" }));
    const conciliacoes = {
      findPorCarga: async () => ({ id: "exp-1", viagemFechadaEm: null, viagemFechadaPorId: null, chegaramAMais: 3 }),
      listChegaramAMais: async () => [
        { ibcId: "ibc-10", semIdentificador: false },
        { ibcId: null, semIdentificador: true },
      ],
      listIbcsNoCiclo: async () => [{
        id: "ibc-10",
        identificador: "10",
        custodia: "CLIENTE",
        motivoBaixa: null,
        alocacaoAbertaId: "aloc-aberta",
        dividaAberta: {
          expedicaoIbcId: "exp-antiga",
          codRep: 4,
          codCli: "B",
          cliente: "Beta",
          numPed: "9",
          identificador: "10",
          codCar: 100,
        },
        codRepSaida: 4,
        codCliSaida: "B",
        clienteSaida: "Beta",
        numPedSaida: "9",
      }],
      listMarcas: async () => [marca({ alocacaoIbcId: "ret", destino: "RETORNOU", numPed: null })],
      fecharViagem,
    } as unknown as IIbcConciliacaoRepository;
    await new FecharViagemIbcUseCase(
      expedicoes([pedido({ quantidadeEsperadaTotal: 1, quantidadeEsperadaVenda: 1 })], [alocacao("ret", "H3")]),
      conciliacoes,
      { execute } as unknown as AbrirEntradaPatioUseCase,
      () => NOW,
    ).execute({ codCar: 202, actorRole: Role.ALMOX, actorId: "almox-1", confirmacoes: ["10"] });
    assert.equal(fecharViagem.mock.callCount(), 1);
    assert.equal(execute.mock.callCount(), 1);
    assert.deepEqual(execute.mock.calls[0]?.arguments[0], {
      actorRole: Role.ALMOX,
      actorId: "almox-1",
      ibcId: "ibc-ret",
      origem: "RETORNO",
    });
  });

  it("repassa stage e dívida da troca sem identificador", async () => {
    const fecharViagem = mock.fn(async (cmd: FecharViagemComando) => {
      assert.equal(cmd.stages[0]?.origem, "TROCA");
      assert.equal(cmd.stages[0]?.identificadorFicou, "H4");
      assert.equal(cmd.efeitos[0]?.motivoBaixa, null);
      assert.equal(cmd.efeitos[0]?.emprestimoVenceEm?.toISOString(), VENCE);
    });
    const conciliacoes = {
      findPorCarga: async () => ({ id: "exp-1", viagemFechadaEm: null, viagemFechadaPorId: null, chegaramAMais: 0 }),
      listChegaramAMais: async () => [],
      listIbcsNoCiclo: async () => [],
      listMarcas: async () => [marca({
        alocacaoIbcId: "troca",
        destino: "TROCA",
        numPed: "10",
        ibcEntradaId: null,
        classificacaoTroca: "SEM_IDENTIFICADOR",
      })],
      listPedidosFechados: async () => [],
      fecharViagem,
    } as unknown as IIbcConciliacaoRepository;
    await new FecharViagemIbcUseCase(
      expedicoes([emprestimo("10")], [alocacao("troca", "H4")]),
      conciliacoes,
      { execute: async () => ({ id: "entrada" }) } as unknown as AbrirEntradaPatioUseCase,
      () => NOW,
    ).execute({ codCar: 202, actorRole: Role.ALMOX, actorId: "almox-1" });
    assert.equal(fecharViagem.mock.callCount(), 1);
  });

  it("recusa fechar troca do pedido incluso e fecha o retorno sem identificador sem dívida", async () => {
    const fecharViagem = mock.fn(async (cmd: FecharViagemComando) => {
      assert.equal(cmd.stages[0]?.origem, "TROCA");
      assert.equal(cmd.stages[0]?.identificadorFicou, "H4");
      assert.equal(cmd.efeitos[0]?.motivoBaixa, "VENDA");
      assert.equal(cmd.efeitos[0]?.emprestimoVenceEm, null);
      assert.deepEqual(cmd.ficaram.map((item) => item.modalidade), ["VENDA"]);
    });
    const execute = mock.fn(async () => ({ id: "entrada" }));
    const conciliacoes = {
      findPorCarga: async () => ({ id: "exp-1", viagemFechadaEm: null, viagemFechadaPorId: null, chegaramAMais: 0 }),
      listChegaramAMais: async () => [],
      listIbcsNoCiclo: async () => [],
      listMarcas: async () => [marca({
        alocacaoIbcId: "troca",
        destino: "TROCA",
        numPed: "10",
        ibcEntradaId: null,
        classificacaoTroca: "FUTURA",
      })],
      listPedidosFechados: async () => [],
      fecharViagem,
    } as unknown as IIbcConciliacaoRepository;
    const useCase = new FecharViagemIbcUseCase(
      expedicoes([pedido({ quantidadeEsperadaTotal: 1, quantidadeEsperadaVenda: 1 })], [alocacao("troca", "H4")]),
      conciliacoes,
      { execute } as unknown as AbrirEntradaPatioUseCase,
      () => NOW,
    );
    await assert.rejects(
      () => useCase.execute({ codCar: 202, actorRole: Role.ALMOX, actorId: "almox-1" }),
      hasCode("IBC_INCLUSO_SEM_TROCA"),
    );
    assert.equal(fecharViagem.mock.callCount(), 0);
    assert.equal(execute.mock.callCount(), 0);

    const semIdentificador = {
      ...conciliacoes,
      listMarcas: async () => [marca({
        alocacaoIbcId: "troca",
        destino: "TROCA",
        numPed: "10",
        ibcEntradaId: null,
        classificacaoTroca: "SEM_IDENTIFICADOR",
      })],
    } as unknown as IIbcConciliacaoRepository;
    await new FecharViagemIbcUseCase(
      expedicoes([pedido({ quantidadeEsperadaTotal: 1, quantidadeEsperadaVenda: 1 })], [alocacao("troca", "H4")]),
      semIdentificador,
      { execute } as unknown as AbrirEntradaPatioUseCase,
      () => NOW,
    ).execute({ codCar: 202, actorRole: Role.ALMOX, actorId: "almox-1" });
    assert.equal(fecharViagem.mock.callCount(), 1);
    assert.equal(execute.mock.callCount(), 0);
  });

  it("não grava 1/2 sem confirmação e grava quando o pedido confirma", async () => {
    const fecharViagem = mock.fn(async (cmd: FecharViagemComando) => {
      assert.deepEqual(cmd.ficaram.map((item) => item.modalidade), ["VENDA"]);
      assert.equal(cmd.efeitos[0]?.motivoBaixa, "VENDA");
      assert.equal(cmd.efeitos[0]?.emprestimoVenceEm, null);
    });
    const conciliacoes = {
      findPorCarga: async () => ({ id: "exp-1", viagemFechadaEm: null, viagemFechadaPorId: null, chegaramAMais: 0 }),
      listChegaramAMais: async () => [],
      listIbcsNoCiclo: async () => [],
      listMarcas: async () => [marca({ alocacaoIbcId: "a1", destino: "FICOU" })],
      fecharViagem,
    } as unknown as IIbcConciliacaoRepository;
    const useCase = new FecharViagemIbcUseCase(
      expedicoes([pedido()], [alocacao("a1", "H1")]),
      conciliacoes,
      { execute: async () => ({ id: "entrada" }) } as unknown as AbrirEntradaPatioUseCase,
      () => NOW,
    );
    await assert.rejects(
      () => useCase.execute({ codCar: 202, actorRole: Role.ALMOX, actorId: "almox-1" }),
      hasCode("IBC_DIVERGENCIA_PEDIDO"),
    );
    assert.equal(fecharViagem.mock.callCount(), 0);
    await useCase.execute({ codCar: 202, actorRole: Role.ALMOX, actorId: "almox-1", confirmacoes: ["10"] });
    assert.equal(fecharViagem.mock.callCount(), 1);
  });

  it("não reescreve viagem já fechada", async () => {
    const fecharViagem = mock.fn(async () => undefined);
    const execute = mock.fn(async () => ({ id: "entrada" }));
    const conciliacoes = {
      findPorCarga: async () => ({ id: "exp-1", viagemFechadaEm: NOW, viagemFechadaPorId: "antes", chegaramAMais: 0 }),
      listChegaramAMais: async () => [],
      listIbcsNoCiclo: async () => [],
      fecharViagem,
    } as unknown as IIbcConciliacaoRepository;
    await assert.rejects(
      () => new FecharViagemIbcUseCase(
        expedicoes([pedido({ quantidadeEsperadaTotal: 1, quantidadeEsperadaVenda: 1 })], []),
        conciliacoes,
        { execute } as unknown as AbrirEntradaPatioUseCase,
        () => NOW,
      ).execute({ codCar: 202, actorRole: Role.ADMIN, actorId: "almox-1" }),
      hasCode("IBC_VIAGEM_JA_FECHADA"),
    );
    assert.equal(fecharViagem.mock.callCount(), 0);
    assert.equal(execute.mock.callCount(), 0);
  });

  it("recusa papel sem escrita antes de fechar", async () => {
    const fecharViagem = mock.fn(async () => undefined);
    const conciliacoes = { fecharViagem } as unknown as IIbcConciliacaoRepository;
    await assert.rejects(
      () => new FecharViagemIbcUseCase(
        {} as IIbcExpedicaoRepository,
        conciliacoes,
        { execute: async () => ({}) } as unknown as AbrirEntradaPatioUseCase,
      ).execute({ codCar: 202, actorRole: Role.LOGISTICA, actorId: "x" }),
      hasCode("IBC_VIAGEM_FORBIDDEN"),
    );
    assert.equal(fecharViagem.mock.callCount(), 0);
  });

  it("grava a dívida do empréstimo na mesma transação e ignora venda e retorno", async () => {
    let naTransacao = false;
    const gravar = mock.fn(async () => {
      assert.equal(naTransacao, true);
    });
    const fecharViagem = mock.fn(async (_cmd: FecharViagemComando, abrir: () => Promise<void>) => {
      naTransacao = true;
      await abrir();
      naTransacao = false;
    });
    const conciliacoes = {
      findPorCarga: async () => ({ id: "exp-1", viagemFechadaEm: null, viagemFechadaPorId: null, chegaramAMais: 0 }),
      listChegaramAMais: async () => [],
      listIbcsNoCiclo: async () => [],
      listMarcas: async () => [
        marca({ alocacaoIbcId: "venda", destino: "FICOU", numPed: "10" }),
        marca({ alocacaoIbcId: "emp", destino: "FICOU", numPed: "20" }),
        marca({ alocacaoIbcId: "ret", destino: "RETORNOU", numPed: null }),
      ],
      listPedidosFechados: async () => [{ numPed: 20, codRep: 15 }, { numPed: "10", codRep: 8 }],
      fecharViagem,
    } as unknown as IIbcConciliacaoRepository;
    const saldos = { listar: async () => [], gravar, aplicar: async () => undefined } as IIbcSaldoRepository;
    await new FecharViagemIbcUseCase(
      expedicoes(
        [pedido({ quantidadeEsperadaTotal: 1, quantidadeEsperadaVenda: 1 }), emprestimo()],
        [alocacao("venda", "H1"), alocacao("emp", "H2"), alocacao("ret", "H3")],
      ),
      conciliacoes,
      { execute: async () => ({ id: "entrada" }) } as unknown as AbrirEntradaPatioUseCase,
      () => NOW,
      undefined,
      saldos,
    ).execute({ codCar: 202, actorRole: Role.ALMOX, actorId: "almox-1" });
    assert.equal(gravar.mock.callCount(), 1);
    const rows = gravar.mock.calls[0]?.arguments[1] as Array<{ ibcId: string; codRep: number | null; tipo: string }>;
    assert.deepEqual(rows.map((item) => [item.ibcId, item.codRep, item.tipo]), [["ibc-emp", 15, "DIVIDA"]]);
  });

  it("não relança dívida quando a viagem já foi fechada", async () => {
    const gravar = mock.fn(async () => undefined);
    const fecharViagem = mock.fn(async () => undefined);
    const conciliacoes = {
      findPorCarga: async () => ({ id: "exp-1", viagemFechadaEm: NOW, viagemFechadaPorId: "antes", chegaramAMais: 0 }),
      listChegaramAMais: async () => [],
      listIbcsNoCiclo: async () => [],
      fecharViagem,
    } as unknown as IIbcConciliacaoRepository;
    await assert.rejects(
      () => new FecharViagemIbcUseCase(
        expedicoes([emprestimo()], [alocacao("emp", "H2")]),
        conciliacoes,
        { execute: async () => ({ id: "entrada" }) } as unknown as AbrirEntradaPatioUseCase,
        () => NOW,
        undefined,
        { listar: async () => [], gravar, aplicar: async () => undefined },
      ).execute({ codCar: 202, actorRole: Role.ADMIN, actorId: "almox-1" }),
      hasCode("IBC_VIAGEM_JA_FECHADA"),
    );
    assert.equal(gravar.mock.callCount(), 0);
    assert.equal(fecharViagem.mock.callCount(), 0);
  });
});

const produtoNaVolta = (
  id: string,
  identificador: string,
  grupoCodigo: string | null,
  universal = false,
): IbcParaCompatibilidade => ({ id: `ibc-${id}`, identificador, universal, grupoCodigo });

const gruposDe = (configurados: readonly string[]): GruposConfiguradosLookup => ({
  listGruposConfigurados: async () => [...configurados],
});

describe("FecharViagemIbcUseCase compatibilidade", () => {
  const soda = pedido({ quantidadeEsperadaTotal: 1, quantidadeEsperadaVenda: 1, gruposCodigo: ["SODA"] });

  function cenario(options: {
    pedidos?: CargaPedidoIbcSnapshot[];
    alocacoes: AlocacaoIbcRecord[];
    marcas: MarcaConciliacaoSalva[];
    ibcs?: IbcParaCompatibilidade[];
    grupos?: readonly string[];
    confirmacoes?: string[];
  }) {
    const fecharViagem = mock.fn(async (_cmd: unknown, abrir?: () => Promise<void>) => {
      await abrir?.();
    });
    const execute = mock.fn(async () => ({ id: "entrada" }));
    const conciliacoes = {
      findPorCarga: async () => ({ id: "exp-1", viagemFechadaEm: null, viagemFechadaPorId: null, chegaramAMais: 0 }),
      listChegaramAMais: async () => [],
      listIbcsNoCiclo: async () => [],
      listMarcas: async () => options.marcas,
      fecharViagem,
    } as unknown as IIbcConciliacaoRepository;
    const useCase = new FecharViagemIbcUseCase(
      expedicoes(options.pedidos ?? [soda], options.alocacoes, options.ibcs),
      conciliacoes,
      { execute } as unknown as AbrirEntradaPatioUseCase,
      () => NOW,
      options.grupos ? gruposDe(options.grupos) : undefined,
    );
    const run = () => useCase.execute({
      codCar: 202,
      actorRole: Role.ALMOX,
      actorId: "almox-1",
      confirmacoes: options.confirmacoes,
    });
    return { run, fecharViagem, execute };
  }

  it("recusa cloro, ácido no pedido de soda e legado antes de gravar", async () => {
    const cloro = cenario({
      alocacoes: [alocacao("a1", "NHC00001")],
      marcas: [marca({ alocacaoIbcId: "a1", destino: "FICOU" })],
      ibcs: [produtoNaVolta("a1", "NHC00001", "CLORO")],
      grupos: ["SODA"],
    });
    await assert.rejects(cloro.run, (error: unknown) => {
      assert.ok(error instanceof AppError);
      assert.equal(error.code, "IBC_PRODUTO_INCOMPATIVEL");
      assert.equal(error.statusCode, 409);
      assert.deepEqual(error.details, {
        identificador: "NHC00001",
        grupoContainer: "CLORO",
        gruposPermitidos: ["SODA"],
      });
      return true;
    });
    assert.equal(cloro.fecharViagem.mock.callCount(), 0);
    assert.equal(cloro.execute.mock.callCount(), 0);

    const acido = cenario({
      pedidos: [
        soda,
        pedido({
          numPed: "20",
          codCli: "C",
          cliente: "Gama",
          quantidadeEsperadaTotal: 1,
          quantidadeEsperadaVenda: 1,
          gruposCodigo: ["ACIDO"],
          posCar: 2,
        }),
      ],
      alocacoes: [alocacao("a1", "NHA00001")],
      marcas: [marca({ alocacaoIbcId: "a1", destino: "FICOU" })],
      ibcs: [produtoNaVolta("a1", "NHA00001", "ACIDO")],
      grupos: ["SODA", "ACIDO"],
      confirmacoes: ["20"],
    });
    await assert.rejects(acido.run, (error: unknown) => {
      assert.ok(error instanceof AppError);
      assert.deepEqual(error.details, {
        identificador: "NHA00001",
        grupoContainer: "ACIDO",
        gruposPermitidos: ["SODA"],
      });
      return true;
    });
    assert.equal(acido.fecharViagem.mock.callCount(), 0);

    const troca = cenario({
      pedidos: [pedido({
        quantidadeEsperadaTotal: 1,
        quantidadeEsperadaVenda: 0,
        quantidadeEsperadaEmprestimo: 1,
        gruposCodigo: ["SODA"],
      })],
      alocacoes: [alocacao("a1", "NHC00001")],
      marcas: [marca({ alocacaoIbcId: "a1", destino: "TROCA", ibcEntradaId: "ibc-in" })],
      ibcs: [produtoNaVolta("a1", "NHC00001", "CLORO")],
      grupos: ["SODA"],
    });
    await assert.rejects(troca.run, (error: unknown) => {
      assert.ok(error instanceof AppError);
      assert.equal(error.code, "IBC_PRODUTO_INCOMPATIVEL");
      return true;
    });
    assert.equal(troca.fecharViagem.mock.callCount(), 0);

    const legado = cenario({
      alocacoes: [alocacao("a1", "HM0007")],
      marcas: [marca({ alocacaoIbcId: "a1", destino: "FICOU" })],
      grupos: ["SODA"],
    });
    await assert.rejects(legado.run, (error: unknown) => {
      assert.ok(error instanceof AppError);
      assert.deepEqual(error.details, {
        identificador: "HM0007",
        grupoContainer: null,
        gruposPermitidos: ["SODA"],
      });
      return true;
    });
    assert.equal(legado.fecharViagem.mock.callCount(), 0);
  });

  it("fecha soda compatível e legado que só retornou", async () => {
    const fechado = cenario({
      alocacoes: [alocacao("ret", "HM0007"), alocacao("fica", "HMS00001")],
      marcas: [
        marca({ alocacaoIbcId: "ret", destino: "RETORNOU", numPed: null }),
        marca({ alocacaoIbcId: "fica", destino: "FICOU" }),
      ],
      ibcs: [produtoNaVolta("fica", "HMS00001", "SODA")],
      grupos: ["SODA"],
    });
    await fechado.run();
    assert.equal(fechado.fecharViagem.mock.callCount(), 1);
    assert.equal(fechado.execute.mock.callCount(), 1);
  });

  it("grupo sem configuração só fecha com universal", async () => {
    const sem = [pedido({ quantidadeEsperadaTotal: 1, quantidadeEsperadaVenda: 1, gruposCodigo: ["SEM"] })];
    const recusado = cenario({
      pedidos: sem,
      alocacoes: [alocacao("a1", "NHSEM0001")],
      marcas: [marca({ alocacaoIbcId: "a1", destino: "FICOU" })],
      ibcs: [produtoNaVolta("a1", "NHSEM0001", "SEM")],
      grupos: [],
    });
    await assert.rejects(recusado.run, (error: unknown) => {
      assert.ok(error instanceof AppError);
      assert.deepEqual(error.details, {
        identificador: "NHSEM0001",
        grupoContainer: "SEM",
        gruposPermitidos: [],
      });
      return true;
    });
    assert.equal(recusado.fecharViagem.mock.callCount(), 0);

    const universal = cenario({
      pedidos: sem,
      alocacoes: [alocacao("a1", "NH00001")],
      marcas: [marca({ alocacaoIbcId: "a1", destino: "FICOU" })],
      ibcs: [produtoNaVolta("a1", "NH00001", null, true)],
      grupos: [],
    });
    await universal.run();
    assert.equal(universal.fecharViagem.mock.callCount(), 1);
  });
});

describe("IbcConciliacaoHttpSchemas.salvar Chegaram a mais", () => {
  it("aceita só o inteiro não negativo e não guarda linhas de identificador", () => {
    const parsed = IbcConciliacaoHttpSchemas.salvar.parse({
      chegaramAMais: 4,
      chegaramAMaisLinhas: [{ identificador: "HM1" }, { semIdentificador: true }],
    });
    assert.equal(parsed.chegaramAMais, 4);
    assert.equal("chegaramAMaisLinhas" in parsed, false);
    assert.equal(IbcConciliacaoHttpSchemas.salvar.safeParse({ chegaramAMais: 0 }).success, true);
    assert.equal(IbcConciliacaoHttpSchemas.salvar.safeParse({ chegaramAMais: -1 }).success, false);
    assert.equal(IbcConciliacaoHttpSchemas.salvar.safeParse({ chegaramAMais: 2.5 }).success, false);
  });
});

describe("IbcConciliacaoHttpSchemas.fechar", () => {
  it("aceita fechar sem corpo e exige numPed na confirmação", () => {
    assert.deepEqual(IbcConciliacaoHttpSchemas.fechar.parse({}), {});
    assert.deepEqual(
      IbcConciliacaoHttpSchemas.fechar.parse({ confirmacoes: [{ numPed: "10" }] }).confirmacoes,
      [{ numPed: "10" }],
    );
    assert.equal(IbcConciliacaoHttpSchemas.fechar.safeParse({ confirmacoes: [{ numPed: "" }] }).success, false);
  });
});
