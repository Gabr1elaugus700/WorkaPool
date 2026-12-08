import { describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import { Role } from "@prisma/client";
import { GetConciliacaoViagemUseCase } from "../../../../../src/features/ibc/useCases/GetConciliacaoViagem.use-case";
import { IIbcExpedicaoRepository } from "../../../../../src/features/ibc/repositories/IIbcExpedicaoRepository";
import { IIbcConciliacaoRepository } from "../../../../../src/features/ibc/repositories/IbcConciliacaoRepository";
import { AppError } from "../../../../../src/utils/AppError";
import {
  AlocacaoIbcRecord,
  CargaExpedicaoRef,
  CargaPedidoIbcSnapshot,
} from "../../../../../src/features/ibc/types/IbcExpedicao.types";

const carga = (): CargaExpedicaoRef => ({
  id: "carga-1",
  codCar: 202,
  destino: "Blumenau",
  situacao: "FECHADA",
  previsaoSaida: new Date("2026-10-12T10:00:00.000Z"),
});

const pedido = (
  overrides: Partial<CargaPedidoIbcSnapshot> & Pick<CargaPedidoIbcSnapshot, "numPed">,
): CargaPedidoIbcSnapshot => ({
  codCli: "C1",
  cliente: "Cliente",
  quantidadeEsperadaTotal: 1,
  quantidadeEsperadaVenda: 1,
  quantidadeEsperadaEmprestimo: 0,
  ibcInvalido: false,
  posCar: 1,
  gruposCodigo: [],
  ...overrides,
});

const alocacao = (identificador: string, numPed: string | null): AlocacaoIbcRecord => ({
  id: `aloc-${identificador}`,
  ibcId: `ibc-${identificador}`,
  cargaId: "carga-1",
  numPed,
  alocadoPorId: "almox-1",
  alocadoEm: new Date("2026-10-11T12:00:00.000Z"),
  expedicaoIbcId: "exp-1",
  identificador,
});

function repos(overrides: {
  expedicao?: Partial<IIbcExpedicaoRepository>;
  conciliacao?: Partial<IIbcConciliacaoRepository>;
} = {}) {
  const expedicoes: IIbcExpedicaoRepository = {
    getCargaByCodCar: mock.fn(async () => carga()),
    listPedidosIbcByCargaId: mock.fn(async () => [
      pedido({ numPed: "10", codCli: "B", cliente: "Beta", posCar: 1, quantidadeEsperadaVenda: 0, quantidadeEsperadaEmprestimo: 1 }),
      pedido({ numPed: "20", codCli: "A", cliente: "Acme", posCar: 2, quantidadeEsperadaVenda: 2, quantidadeEsperadaEmprestimo: 1 }),
    ]),
    listAlocacoesByCargaId: mock.fn(async () => [alocacao("H0020", "20"), alocacao("H0010", "10")]),
    listPlacaPaletaPorIbcIds: mock.fn(async () => new Map()),
    ...overrides.expedicao,
  } as IIbcExpedicaoRepository;
  const conciliacoes: IIbcConciliacaoRepository = {
    findPorCarga: mock.fn(async () => ({ id: "exp-1", viagemFechadaEm: null, viagemFechadaPorId: null, chegaramAMais: 0 })),
    listMarcas: mock.fn(async () => [
      { alocacaoIbcId: "aloc-H0010", destino: "FICOU" as const, modalidade: "EMPRESTIMO" as const, ibcEntradaId: null },
    ]),
    listRetornos: mock.fn(async () => [
      { chaveCliente: "B\u0000Beta", quantidadePapel: 1, confirmouDivergencia: false },
    ]),
    listPedidosFechados: mock.fn(async () => []),
    listChegaramAMais: mock.fn(async () => []),
    listIbcsNoCiclo: mock.fn(async () => []),
    findPorIdentificadores: mock.fn(async () => []),
    ...overrides.conciliacao,
  };
  return { expedicoes, conciliacoes };
}

const hasCode = (code: string, statusCode: number) => (error: unknown) => {
  assert.ok(error instanceof AppError);
  assert.equal(error.code, code);
  assert.equal(error.statusCode, statusCode);
  return true;
};

describe("GetConciliacaoViagemUseCase", () => {
  it("recusa papel sem escrita", async () => {
    const { expedicoes, conciliacoes } = repos();
    const useCase = new GetConciliacaoViagemUseCase(expedicoes, conciliacoes);
    await assert.rejects(() => useCase.execute({ codCar: 202, actorRole: Role.LOGISTICA }), hasCode("IBC_VIAGEM_FORBIDDEN", 403));
  });

  it("recusa carga sem expedição", async () => {
    const { expedicoes, conciliacoes } = repos({
      conciliacao: { findPorCarga: mock.fn(async () => null) },
    });
    await assert.rejects(
      () => new GetConciliacaoViagemUseCase(expedicoes, conciliacoes).execute({ codCar: 202, actorRole: Role.ALMOX }),
      hasCode("IBC_EXPEDICAO_AUSENTE", 409),
    );
  });

  it("não herda o pedido da saída e lista o esperado dos pedidos elegíveis", async () => {
    const { expedicoes, conciliacoes } = repos();
    const view = await new GetConciliacaoViagemUseCase(expedicoes, conciliacoes).execute({
      codCar: 202,
      actorRole: Role.ADMIN,
    });

    assert.equal(view.expedicaoIbcId, "exp-1");
    assert.equal(view.viagemFechadaEm, null);
    assert.deepEqual(view.itens.map((item) => item.identificador), ["H0010", "H0020"]);
    assert.equal(view.itens[0]?.destino, "FICOU");
    assert.equal(view.itens[0]?.modalidade, "EMPRESTIMO");
    assert.equal(view.itens[0]?.modalidadeSugerida, null);
    assert.equal(view.itens[1]?.destino, null);
    assert.equal(view.itens[0]?.numPed, null);
    assert.equal(view.itens[1]?.numPed, null);
    assert.equal(view.itens[0]?.codCli, null);
    assert.deepEqual(view.pedidos, [
      {
        numPed: "10",
        codCli: "B",
        cliente: "Beta",
        incluso: false,
        quantidadeEsperada: 1,
        quantidadeApontada: 0,
        posCar: 1,
        gruposCodigo: [],
        vendedor: null,
      },
    ]);
    assert.deepEqual(view.clientes, [
      { chaveCliente: "B\u0000Beta", codCli: "B", cliente: "Beta", quantidadePapel: 1, confirmouDivergencia: false },
      { chaveCliente: "A\u0000Acme", codCli: "A", cliente: "Acme", quantidadePapel: null, confirmouDivergencia: false },
    ]);
  });

  it("mostra o pedido apontado e soma ficou com troca", async () => {
    const { expedicoes, conciliacoes } = repos({
      conciliacao: {
        listMarcas: mock.fn(async () => [
          { alocacaoIbcId: "aloc-H0010", destino: "FICOU" as const, modalidade: "EMPRESTIMO" as const, numPed: "10", ibcEntradaId: null },
          { alocacaoIbcId: "aloc-H0020", destino: "TROCA" as const, modalidade: "EMPRESTIMO" as const, numPed: "10", ibcEntradaId: null },
        ]),
        listRetornos: mock.fn(async () => []),
        listChegaramAMais: mock.fn(async () => []),
      },
    });
    const view = await new GetConciliacaoViagemUseCase(expedicoes, conciliacoes).execute({
      codCar: 202,
      actorRole: Role.ALMOX,
    });
    assert.deepEqual(view.itens.map((item) => item.numPed), ["10", "10"]);
    assert.equal(view.pedidos[0]?.quantidadeEsperada, 1);
    assert.equal(view.pedidos[0]?.quantidadeApontada, 2);
  });

  it("conserva o pedido de viagem já fechada e tolera alocação sem pedido", async () => {
    const fechadaEm = new Date("2026-10-12T18:00:00.000Z");
    const { expedicoes, conciliacoes } = repos({
      expedicao: {
        listAlocacoesByCargaId: mock.fn(async () => [
          alocacao("H0020", "20"),
          alocacao("H0010", "10"),
          alocacao("H0099", null),
        ]),
      },
      conciliacao: {
        findPorCarga: mock.fn(async () => ({
          id: "exp-1",
          viagemFechadaEm: fechadaEm,
          viagemFechadaPorId: "almox-1",
          chegaramAMais: 5,
        })),
        listMarcas: mock.fn(async () => [
          { alocacaoIbcId: "aloc-H0010", destino: "FICOU" as const, modalidade: "EMPRESTIMO" as const, numPed: null, ibcEntradaId: null },
        ]),
        listRetornos: mock.fn(async () => []),
        listChegaramAMais: mock.fn(async () => []),
        listPedidosFechados: mock.fn(async () => [
          { numPed: "10", vendedor: " Carlos " },
          { numPed: "20", vendedor: "" },
        ]),
      },
    });

    const view = await new GetConciliacaoViagemUseCase(expedicoes, conciliacoes).execute({
      codCar: 202,
      actorRole: Role.ALMOX,
    });

    assert.equal(view.viagemFechadaEm, fechadaEm);
    const porIdentificador = new Map(view.itens.map((item) => [item.identificador, item.numPed]));
    assert.equal(porIdentificador.get("H0020"), "20");
    assert.equal(porIdentificador.get("H0010"), "10");
    assert.equal(porIdentificador.get("H0099"), null);
    assert.equal(view.pedidos[0]?.numPed, "10");
    assert.equal(view.pedidos[0]?.quantidadeApontada, 1);
    assert.equal(view.pedidos[0]?.vendedor, "Carlos");
    assert.equal(view.pedidos.some((pedido) => pedido.numPed === "20"), false);
  });
});
