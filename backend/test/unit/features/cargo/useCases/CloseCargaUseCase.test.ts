import { describe, it, mock, after } from "node:test";
import assert from "node:assert/strict";
import { CloseCargaUseCase } from "../../../../../src/features/cargo/useCases/CloseCarga.use-case";
import { Carga, SituacaoCarga } from "../../../../../src/features/cargo/entities/Carga";
import { Pedido } from "../../../../../src/features/cargo/entities/Pedido";
import { ICargoRepository } from "../../../../../src/features/cargo/repositories/ICargoRepository";
import { PedidoStageWatchdogService } from "../../../../../src/features/cargo/services/PedidoStageWatchdogService";
import { InMemoryLogMovimentacaoCargaRepository } from "../../../../helpers/InMemoryLogMovimentacaoCargaRepository";
import { PedidoService } from "../../../../../src/features/pedidos/services/PedidoService";
import { HistoricoPesoPedido } from "../../../../../src/features/pedidos/entities/HistoricoPesoPedido";
import { AppError } from "../../../../../src/utils/AppError";
import { FakeSapiens } from "../../../../helpers/FakeSapiens";
import { PedidoRaw } from "../../../../../src/features/pedidos/types/PedidoRaw";

type CloseCargaRepositoryMock = Pick<
  ICargoRepository,
  | "getCargaByCodCar"
  | "getPedidosPorCarga"
  | "validarCargaSapiens"
  | "closeCarga"
  | "findTruckById"
  | "findDespachoByCargaId"
>;

const mockPedidoService = {} as PedidoService;
const createNoopStageWatchdog = (): PedidoStageWatchdogService =>
  ({
    processarFechamento: mock.fn(async () => ({
      pedidosEmStage: [],
      pedidosRemovidos: [],
      pedidosPausados: [],
      pedidosResetados: [],
    })),
  }) as unknown as PedidoStageWatchdogService;

const CAMINHAO_ID = "truck-1";
const FECHADO_POR_ID = "logistica-1";

const buildCarga = (
  codCar: number,
  situacao: SituacaoCarga = SituacaoCarga.ABERTA,
): Carga =>
  new Carga({
    id: `carga-${codCar}`,
    codCar,
    destino: "Blumenau",
    pesoMaximo: 10000,
    previsaoSaida: new Date("2026-03-25T10:00:00.000Z"),
    situacao,
  });

const buildPedido = (id: string, numPed: string): Pedido =>
  new Pedido({
    id,
    numPed,
    cliente: "Cliente Teste",
    cidade: "Blumenau",
    estado: "SC",
    vendedor: "Vendedor Teste",
    peso: 120,
    qtdOri: 1,
  });

const buildRow = (overrides: Partial<PedidoRaw>): PedidoRaw => ({
  NUM_PED: "1001",
  COD_CLI: "C1",
  CLIENTE: "Cliente Teste",
  CIDADE: "Blumenau",
  ESTADO: "SC",
  VENDEDOR: "Vendedor Teste",
  CODREP: 1,
  BLOQUEADO: "N",
  PESO: 120,
  PRODUTOS: "Produto",
  DERIVACAO: "001",
  QUANTIDADE: 1,
  CODCAR: 10,
  POSCAR: 1,
  SITCAR: "A",
  SITPED: 1,
  QTD_ORI_PED: 1,
  ...overrides,
});

const despachoInput = (codCar: number) => ({
  codCar,
  caminhaoId: CAMINHAO_ID,
  fechadoPorId: FECHADO_POR_ID,
});

const buildHappyRepository = (
  carga: Carga,
  pedidos: Pedido[],
  overrides: Partial<CloseCargaRepositoryMock> = {},
): CloseCargaRepositoryMock => {
  const closedCarga = new Carga({
    ...carga,
    situacao: SituacaoCarga.FECHADA,
    closedAt: new Date("2026-08-24T12:00:00.000Z"),
  });

  return {
    getCargaByCodCar: mock.fn(async () => carga),
    getPedidosPorCarga: mock.fn(async () => pedidos),
    validarCargaSapiens: mock.fn(async () => true),
    findTruckById: mock.fn(async (id: string) =>
      id === CAMINHAO_ID
        ? { id: CAMINHAO_ID, name: "Truck 01", plate: "ABC1D23", active: true }
        : null,
    ),
    findDespachoByCargaId: mock.fn(async () => null),
    closeCarga: mock.fn(async () => ({
      carga: closedCarga,
      pedidosSalvos: pedidos.length,
      despacho: {
        id: "despacho-1",
        cargaId: carga.id,
        caminhaoId: CAMINHAO_ID,
        fechadoPorId: FECHADO_POR_ID,
        fechadoEm: new Date("2026-08-24T12:00:00.000Z"),
      },
    })),
    ...overrides,
  };
};

describe("CloseCargaUseCase", () => {
  after(async () => {
    await new Promise((resolve) => setImmediate(resolve));
    await new Promise((resolve) => setTimeout(resolve, 100));
  });

  it("fecha carga com caminhão ativo e sem motoristaId; cria CargaDespacho só com truck", async () => {
    const carga = buildCarga(808);
    const pedidos = [buildPedido("1", "8001")];
    const findUserById = mock.fn(async () => {
      throw new Error("findUserById não deve ser chamado sem motorista");
    });
    const mockRepository = buildHappyRepository(carga, pedidos, {
      closeCarga: mock.fn(async () => ({
        carga: new Carga({
          ...carga,
          situacao: SituacaoCarga.FECHADA,
          closedAt: new Date("2026-08-24T12:00:00.000Z"),
        }),
        pedidosSalvos: pedidos.length,
        despacho: {
          id: "despacho-1",
          cargaId: carga.id,
          caminhaoId: CAMINHAO_ID,
          fechadoPorId: FECHADO_POR_ID,
          fechadoEm: new Date("2026-08-24T12:00:00.000Z"),
        },
      })),
    });
    // Keep findUserById off the typed mock; assert via side channel if present
    Object.assign(mockRepository, { findUserById });
    const useCase = new CloseCargaUseCase(
      mockRepository as ICargoRepository,
      mockPedidoService,
      createNoopStageWatchdog(),
    );

    const resultado = await useCase.execute({
      codCar: 808,
      caminhaoId: CAMINHAO_ID,
      fechadoPorId: FECHADO_POR_ID,
    });

    assert.strictEqual(resultado.carga.situacao, SituacaoCarga.FECHADA);
    assert.strictEqual(resultado.despacho.caminhaoId, CAMINHAO_ID);
    assert.equal("motoristaId" in resultado.despacho, false);
    assert.strictEqual(findUserById.mock.calls.length, 0);

    const closeCall = mockRepository.closeCarga.mock.calls[0];
    assert.ok(closeCall);
    assert.deepStrictEqual(closeCall.arguments[0], {
      codCar: 808,
      caminhaoId: CAMINHAO_ID,
      fechadoPorId: FECHADO_POR_ID,
    });
  });

  it("rejeita fechar carga sem caminhaoId; carga permanece ABERTA e sem CargaDespacho", async () => {
    const carga = buildCarga(101);
    const pedidos = [buildPedido("1", "1001")];
    const closeCarga = mock.fn(async () => {
      throw new Error("closeCarga não deve ser chamado");
    });

    const mockRepository = buildHappyRepository(carga, pedidos, { closeCarga });
    const useCase = new CloseCargaUseCase(
      mockRepository as ICargoRepository,
      mockPedidoService,
      createNoopStageWatchdog(),
    );

    await assert.rejects(
      async () =>
        useCase.execute({
          codCar: 101,
          fechadoPorId: FECHADO_POR_ID,
        }),
      (error: unknown) => {
        assert.ok(error instanceof AppError);
        assert.strictEqual(error.statusCode, 400);
        assert.strictEqual(error.code, "CARGO_DESPACHO_REQUIRED");
        return true;
      },
    );

    assert.strictEqual(closeCarga.mock.calls.length, 0);
    assert.strictEqual(carga.situacao, SituacaoCarga.ABERTA);
  });

  it("fecha carga com Trucks válido e cria CargaDespacho com auditoria", async () => {
    const carga = buildCarga(202);
    const pedidos = [buildPedido("1", "2001"), buildPedido("2", "2002")];
    const mockRepository = buildHappyRepository(carga, pedidos);
    const useCase = new CloseCargaUseCase(
      mockRepository as ICargoRepository,
      mockPedidoService,
      createNoopStageWatchdog(),
    );

    const resultado = await useCase.execute(despachoInput(202));

    assert.strictEqual(resultado.carga.situacao, SituacaoCarga.FECHADA);
    assert.strictEqual(resultado.pedidosSalvos, 2);
    assert.ok(resultado.despacho);
    assert.strictEqual(resultado.despacho.caminhaoId, CAMINHAO_ID);
    assert.strictEqual(resultado.despacho.fechadoPorId, FECHADO_POR_ID);
    assert.ok(resultado.despacho.fechadoEm instanceof Date);

    const closeCall = mockRepository.closeCarga.mock.calls[0];
    assert.ok(closeCall);
    assert.deepStrictEqual(closeCall.arguments[0], {
      codCar: 202,
      caminhaoId: CAMINHAO_ID,
      fechadoPorId: FECHADO_POR_ID,
    });
  });

  it("rejeita fechar carga já FECHADA (1:1 CargaDespacho)", async () => {
    const carga = buildCarga(404, SituacaoCarga.FECHADA);
    const pedidos = [buildPedido("1", "4001")];
    const closeCarga = mock.fn(async () => {
      throw new Error("closeCarga não deve ser chamado");
    });
    const mockRepository = buildHappyRepository(carga, pedidos, {
      closeCarga,
      findDespachoByCargaId: mock.fn(async () => ({
        id: "despacho-existente",
        cargaId: carga.id,
        caminhaoId: CAMINHAO_ID,
        fechadoPorId: FECHADO_POR_ID,
        fechadoEm: new Date("2026-08-20T10:00:00.000Z"),
      })),
    });
    const useCase = new CloseCargaUseCase(
      mockRepository as ICargoRepository,
      mockPedidoService,
      createNoopStageWatchdog(),
    );

    await assert.rejects(
      async () => useCase.execute(despachoInput(404)),
      (error: unknown) => {
        assert.ok(error instanceof AppError);
        assert.strictEqual(error.statusCode, 409);
        assert.strictEqual(error.code, "CARGO_JA_FECHADA");
        return true;
      },
    );

    assert.strictEqual(closeCarga.mock.calls.length, 0);
  });

  it("rejeita caminhão (Trucks) inativo", async () => {
    const carga = buildCarga(707);
    const pedidos = [buildPedido("1", "7001")];
    const closeCarga = mock.fn(async () => {
      throw new Error("closeCarga não deve ser chamado");
    });
    const mockRepository = buildHappyRepository(carga, pedidos, {
      closeCarga,
      findTruckById: mock.fn(async () => ({
        id: CAMINHAO_ID,
        name: "Truck Inativo",
        plate: "XYZ9Z99",
        active: false,
      })),
    });
    const useCase = new CloseCargaUseCase(
      mockRepository as ICargoRepository,
      mockPedidoService,
      createNoopStageWatchdog(),
    );

    await assert.rejects(
      async () => useCase.execute(despachoInput(707)),
      (error: unknown) => {
        assert.ok(error instanceof AppError);
        assert.strictEqual(error.statusCode, 400);
        assert.strictEqual(error.code, "CARGO_CAMINHAO_INATIVO");
        return true;
      },
    );

    assert.strictEqual(closeCarga.mock.calls.length, 0);
  });

  it("rejeita caminhão (Trucks) inexistente", async () => {
    const carga = buildCarga(606);
    const pedidos = [buildPedido("1", "6001")];
    const closeCarga = mock.fn(async () => {
      throw new Error("closeCarga não deve ser chamado");
    });
    const mockRepository = buildHappyRepository(carga, pedidos, {
      closeCarga,
      findTruckById: mock.fn(async () => null),
    });
    const useCase = new CloseCargaUseCase(
      mockRepository as ICargoRepository,
      mockPedidoService,
      createNoopStageWatchdog(),
    );

    await assert.rejects(
      async () => useCase.execute(despachoInput(606)),
      (error: unknown) => {
        assert.ok(error instanceof AppError);
        assert.strictEqual(error.statusCode, 404);
        assert.strictEqual(error.code, "CARGO_CAMINHAO_NAO_ENCONTRADO");
        return true;
      },
    );

    assert.strictEqual(closeCarga.mock.calls.length, 0);
  });

  it("deve lançar erro com todos os pedidos sem carga no Sapiens", async () => {
    const carga = buildCarga(101);
    const pedidos = [
      buildPedido("1", "1001"),
      buildPedido("2", "1002"),
      buildPedido("3", "1003"),
    ];
    const closeCarga = mock.fn(async () => {
      throw new Error("closeCarga não deve ser chamado");
    });
    const mockRepository = buildHappyRepository(carga, pedidos, {
      closeCarga,
      validarCargaSapiens: mock.fn(async (numPed: number) => numPed === 1002),
    });
    const useCase = new CloseCargaUseCase(
      mockRepository as ICargoRepository,
      mockPedidoService,
      createNoopStageWatchdog(),
    );

    await assert.rejects(
      async () => useCase.execute(despachoInput(101)),
      (error: unknown) => {
        assert.ok(error instanceof AppError);
        assert.strictEqual(
          error.message,
          "Os seguintes pedidos não estão vinculados a nenhuma carga no sistema Sapiens: 1001, 1003",
        );
        assert.strictEqual(error.code, "CARGO_PEDIDOS_FORA_DO_SAPIENS");
        return true;
      },
    );

    assert.strictEqual(mockRepository.validarCargaSapiens.mock.calls.length, 3);
    assert.strictEqual(closeCarga.mock.calls.length, 0);
  });

  it("deve fechar a carga quando todos os pedidos estão vinculados no Sapiens", async () => {
    const carga = buildCarga(202);
    const pedidos = [buildPedido("1", "2001"), buildPedido("2", "2002")];
    const mockRepository = buildHappyRepository(carga, pedidos);
    const useCase = new CloseCargaUseCase(
      mockRepository as ICargoRepository,
      mockPedidoService,
      createNoopStageWatchdog(),
    );

    const resultado = await useCase.execute(despachoInput(202));

    assert.strictEqual(mockRepository.validarCargaSapiens.mock.calls.length, 2);
    assert.strictEqual(mockRepository.closeCarga.mock.calls.length, 1);
    assert.strictEqual(resultado.pedidosSalvos, 2);
    assert.deepStrictEqual(resultado.pedidosSemCargaSapiens, []);
    assert.strictEqual(resultado.carga.codCar, 202);
  });

  it("WDOG-20/21 aplica stage antes de fechar e salva foto sem pedido ainda aberto", async () => {
    const carga = buildCarga(10, SituacaoCarga.SOLICITADA);
    const fakeSapiens = new FakeSapiens({
      cargas: [carga],
      rows: [
        buildRow({ NUM_PED: "1001", SITPED: 4, CODCAR: 10, POSCAR: 2, PESO: 120 }),
        buildRow({ NUM_PED: "2002", SITPED: 1, CODCAR: 10, POSCAR: 1, PESO: 80 }),
      ],
      trucks: [
        { id: CAMINHAO_ID, name: "Truck 01", plate: "ABC1D23", active: true },
      ],
    });
    const stageWatchdog = new PedidoStageWatchdogService({
      pedidosRepository: fakeSapiens,
      cargoRepository: fakeSapiens,
      logMovimentacaoRepository: new InMemoryLogMovimentacaoCargaRepository(),
    });
    const useCase = new CloseCargaUseCase(
      fakeSapiens,
      mockPedidoService,
      stageWatchdog,
    );

    const resultado = await useCase.execute(despachoInput(10));

    assert.strictEqual(resultado.carga.situacao, SituacaoCarga.FECHADA);
    assert.strictEqual(resultado.pedidosSalvos, 1);
    assert.deepStrictEqual(fakeSapiens.getRowsForPedido(1001).map((row) => [row.CODCAR, row.POSCAR]), [[0, 0]]);
    assert.strictEqual(fakeSapiens.getWriteCounts().pedidosCargaAtualizados, 1);
  });

  it("grava SAIU_NO_FECHAMENTO com quem fechou e deixa o pedido aberto fora da foto", async () => {
    const carga = buildCarga(10, SituacaoCarga.SOLICITADA);
    const fechadoEm = new Date("2026-08-24T12:00:00.000Z");
    const fakeSapiens = new FakeSapiens({
      cargas: [carga],
      rows: [
        buildRow({ NUM_PED: "1001", SITPED: 4, CODCAR: 10, POSCAR: 2, PESO: 120 }),
        buildRow({ NUM_PED: "2002", SITPED: 1, CODCAR: 10, POSCAR: 1, PESO: 80 }),
      ],
      historicos: [
        new HistoricoPesoPedido(1001, 90, carga.codCar, new Date("2026-08-20T08:00:00.000Z")),
      ],
      trucks: [
        { id: CAMINHAO_ID, name: "Truck 01", plate: "ABC1D23", active: true },
      ],
    });
    const log = new InMemoryLogMovimentacaoCargaRepository();
    const stageWatchdog = new PedidoStageWatchdogService({
      pedidosRepository: fakeSapiens,
      cargoRepository: fakeSapiens,
      logMovimentacaoRepository: log,
      now: () => fechadoEm,
    });
    const useCase = new CloseCargaUseCase(
      fakeSapiens,
      mockPedidoService,
      stageWatchdog,
    );

    const resultado = await useCase.execute({
      ...despachoInput(10),
      role: "LOGISTICA",
    });

    assert.strictEqual(resultado.pedidosSalvos, 1);
    assert.deepStrictEqual(
      fakeSapiens.getRowsForPedido(1001).map((row) => [row.CODCAR, row.POSCAR]),
      [[0, 0]],
    );
    assert.deepStrictEqual(
      fakeSapiens.getRowsForPedido(2002).map((row) => [row.CODCAR, row.POSCAR]),
      [[10, 1]],
    );
    const trilha = await log.listByCarga(10);
    assert.deepStrictEqual(
      trilha.map((linha) => ({
        numPed: linha.numPed,
        motivo: linha.motivo,
        origem: linha.origem,
        usuarioId: linha.usuarioId,
        role: linha.role,
        sitpedAgora: linha.sitpedAgora,
        posCarAgora: linha.posCarAgora,
        pesoObservado: linha.pesoObservado,
        pesoConfirmado: linha.pesoConfirmado,
        ocorridoEm: linha.ocorridoEm,
      })),
      [
        {
          numPed: 1001,
          motivo: "SAIU_NO_FECHAMENTO",
          origem: "WATCHDOG",
          usuarioId: FECHADO_POR_ID,
          role: "LOGISTICA",
          sitpedAgora: 4,
          posCarAgora: 0,
          pesoObservado: 120,
          pesoConfirmado: 90,
          ocorridoEm: fechadoEm,
        },
      ],
    );
  });

  it("deve retornar erro quando um pedido da lista está com situação 1 no Sapiens", async () => {
    const carga = buildCarga(303);
    const pedidos = [buildPedido("1", "3001"), buildPedido("2", "3002")];
    const closeCarga = mock.fn(async () => {
      throw new Error("closeCarga não deve ser chamado");
    });
    const mockRepository = buildHappyRepository(carga, pedidos, {
      closeCarga,
      validarCargaSapiens: mock.fn(async (numPed: number) => numPed !== 3001),
    });
    const useCase = new CloseCargaUseCase(
      mockRepository as ICargoRepository,
      mockPedidoService,
      createNoopStageWatchdog(),
    );

    await assert.rejects(
      async () => useCase.execute(despachoInput(303)),
      (error: unknown) => {
        assert.ok(error instanceof AppError);
        assert.strictEqual(
          error.message,
          "Os seguintes pedidos não estão vinculados a nenhuma carga no sistema Sapiens: 3001",
        );
        assert.strictEqual(error.code, "CARGO_PEDIDOS_FORA_DO_SAPIENS");
        return true;
      },
    );

    assert.strictEqual(mockRepository.validarCargaSapiens.mock.calls.length, 2);
    assert.strictEqual(closeCarga.mock.calls.length, 0);
  });
});
