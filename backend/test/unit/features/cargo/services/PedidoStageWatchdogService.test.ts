import assert from 'node:assert/strict';
import { describe, it, mock } from 'node:test';
import { Carga, SituacaoCarga } from '../../../../../src/features/cargo/entities/Carga';
import {
  IPedidoStageRepository,
  PedidoStageRecord,
  PedidoStageSaveInput,
} from '../../../../../src/features/cargo/repositories/PedidoStageRepository';
import { PedidoStageWatchdogService } from '../../../../../src/features/cargo/services/PedidoStageWatchdogService';
import { type LogMovimentacaoCargaRecord } from '../../../../../src/features/cargo/repositories/LogMovimentacaoCargaRepository';
import { HistoricoPesoPedido } from '../../../../../src/features/pedidos/entities/HistoricoPesoPedido';
import { InMemoryLogMovimentacaoCargaRepository } from '../../../../helpers/InMemoryLogMovimentacaoCargaRepository';
import { IPedidosRepository } from '../../../../../src/features/pedidos/repositories/IPedidosRepository';
import { PedidoRaw } from '../../../../../src/features/pedidos/types/PedidoRaw';
import { FakeSapiens } from '../../../../helpers/FakeSapiens';

const buildCarga = (): Carga =>
  new Carga({
    id: 'carga-1',
    codCar: 10,
    destino: 'Blumenau',
    pesoMaximo: 1000,
    previsaoSaida: new Date('2026-08-20T10:00:00.000Z'),
    situacao: SituacaoCarga.ABERTA,
  });

const buildRow = (overrides: Partial<PedidoRaw>): PedidoRaw => ({
  NUM_PED: '1001',
  COD_CLI: 'C1',
  CLIENTE: 'Cliente Teste',
  CIDADE: 'Blumenau',
  ESTADO: 'SC',
  VENDEDOR: 'Vendedor Teste',
  CODREP: 1,
  BLOQUEADO: 'N',
  PESO: 100,
  PRODUTOS: 'Produto',
  DERIVACAO: '001',
  QUANTIDADE: 1,
  CODCAR: 10,
  POSCAR: 2,
  SITCAR: 'A',
  SITPED: 4,
  QTD_ORI_PED: 1,
  ...overrides,
});

class InMemoryPedidoStageRepository implements IPedidoStageRepository {
  private readonly records: PedidoStageRecord[] = [];
  public createCount = 0;

  async findActiveByPedidoCarga(
    numPed: number,
    codCar: number,
  ): Promise<PedidoStageRecord | null> {
    return (
      this.records.find(
        (record) => record.numPed === numPed && record.codCar === codCar,
      ) ?? null
    );
  }

  async save(input: PedidoStageSaveInput): Promise<PedidoStageRecord> {
    const existing = await this.findActiveByPedidoCarga(input.numPed, input.codCar);
    if (!existing) {
      this.createCount += 1;
      const createdAt = new Date();
      const created: PedidoStageRecord = {
        id: `stage-${this.records.length + 1}`,
        ...input,
        confirmedNumPedsSnapshot: [...input.confirmedNumPedsSnapshot],
        createdAt,
        updatedAt: createdAt,
      };
      this.records.push(created);
      return created;
    }

    Object.assign(existing, input, {
      confirmedNumPedsSnapshot: [...input.confirmedNumPedsSnapshot],
      updatedAt: new Date(),
    });
    return existing;
  }

  all(): readonly PedidoStageRecord[] {
    return this.records;
  }
}

function decisaoSemId(record: LogMovimentacaoCargaRecord): Omit<LogMovimentacaoCargaRecord, 'id'> {
  return {
    codCar: record.codCar,
    numPed: record.numPed,
    ocorridoEm: record.ocorridoEm,
    origem: record.origem,
    usuarioId: record.usuarioId,
    role: record.role,
    motivo: record.motivo,
    sitpedAntes: record.sitpedAntes,
    sitpedAgora: record.sitpedAgora,
    pesoConfirmado: record.pesoConfirmado,
    pesoObservado: record.pesoObservado,
    posCarAntes: record.posCarAntes,
    posCarAgora: record.posCarAgora,
    codCarDestino: record.codCarDestino,
  };
}

const buildStageOnlyPedidosRepository = (
  snapshots: Awaited<ReturnType<IPedidosRepository['getPedidosStageByCarga']>>,
): IPedidosRepository => ({
  getPedidos: async () => [],
  getPedidosByCarga: async () => [],
  getPedidosStageByCarga: async () => snapshots,
  getPedidoWeight: async (numPed: number) => ({ numPed, peso: 0 }),
  getPedidoSituacaoSapiens: async (numPed: number) => ({ numPed, sitPed: 1 }),
  createHistoricoPeso: async () => {},
  getLastHistoricoPeso: async () => null,
});

describe('PedidoStageWatchdogService', () => {
  it('WDOG-05 registra primeira observação de stage com início, peso, posição e confirmados', async () => {
    const carga = buildCarga();
    const stageRepository = new InMemoryPedidoStageRepository();
    const fakeSapiens = new FakeSapiens({
      cargas: [carga],
      rows: [
        buildRow({ NUM_PED: '1001', SITPED: 4, POSCAR: 2, PESO: 100 }),
        buildRow({ NUM_PED: '2002', SITPED: 1, POSCAR: 1, PESO: 50 }),
      ],
      historicos: [
        new HistoricoPesoPedido(1001, 100, carga.codCar, new Date('2026-08-20T08:00:00.000Z')),
      ],
    });
    const now = new Date('2026-08-20T10:00:00.000Z');
    const service = new PedidoStageWatchdogService({
      pedidosRepository: fakeSapiens,
      cargoRepository: fakeSapiens,
      stageRepository,
      logMovimentacaoRepository: new InMemoryLogMovimentacaoCargaRepository(),
      now: () => now,
    });

    const result = await service.processarCarga(carga);

    assert.deepStrictEqual(result.pedidosEmStage, [1001]);
    assert.strictEqual(stageRepository.createCount, 1);
    const [stage] = stageRepository.all();
    assert.strictEqual(stage.numPed, 1001);
    assert.strictEqual(stage.codCar, 10);
    assert.strictEqual(stage.stageStartedAt?.toISOString(), now.toISOString());
    assert.strictEqual(stage.observedPeso, 100);
    assert.strictEqual(stage.savedPosCar, 2);
    assert.deepStrictEqual(stage.confirmedNumPedsSnapshot, [2002]);
    assert.strictEqual(stage.openAccumulatedMs, 0);
    assert.strictEqual(stage.lastObservedSitPed, 4);
    assert.strictEqual(fakeSapiens.getWriteCounts().pedidosCargaAtualizados, 0);
  });

  it('WDOG-06/07 não cria outra linha nem grava histórico quando dois ticks abertos são iguais', async () => {
    const carga = buildCarga();
    const stageRepository = new InMemoryPedidoStageRepository();
    const fakeSapiens = new FakeSapiens({
      cargas: [carga],
      rows: [buildRow({ NUM_PED: '1001', SITPED: 4, PESO: 100 })],
      historicos: [
        new HistoricoPesoPedido(1001, 100, carga.codCar, new Date('2026-08-20T08:00:00.000Z')),
      ],
    });
    let currentTime = new Date('2026-08-20T10:00:00.000Z');
    const service = new PedidoStageWatchdogService({
      pedidosRepository: fakeSapiens,
      cargoRepository: fakeSapiens,
      stageRepository,
      logMovimentacaoRepository: new InMemoryLogMovimentacaoCargaRepository(),
      now: () => currentTime,
    });

    await service.processarCarga(carga);
    currentTime = new Date('2026-08-20T10:02:00.000Z');
    await service.processarCarga(carga);

    assert.strictEqual(stageRepository.createCount, 1);
    assert.strictEqual(stageRepository.all().length, 1);
    assert.strictEqual(fakeSapiens.getHistoricos().length, 1);
    assert.strictEqual(fakeSapiens.getWriteCounts().historicosCriados, 0);
  });

  it('WDOG-08 remove vínculo no primeiro tick quando o peso aberto é maior que o confirmado', async () => {
    const carga = buildCarga();
    const stageRepository = new InMemoryPedidoStageRepository();
    const fakeSapiens = new FakeSapiens({
      cargas: [carga],
      rows: [buildRow({ NUM_PED: '1001', SITPED: 4, PESO: 100.001 })],
      historicos: [
        new HistoricoPesoPedido(1001, 100, carga.codCar, new Date('2026-08-20T08:00:00.000Z')),
      ],
    });
    const service = new PedidoStageWatchdogService({
      pedidosRepository: fakeSapiens,
      cargoRepository: fakeSapiens,
      stageRepository,
      logMovimentacaoRepository: new InMemoryLogMovimentacaoCargaRepository(),
      now: () => new Date('2026-08-20T10:00:00.000Z'),
    });

    const result = await service.processarCarga(carga);

    assert.deepStrictEqual(result.pedidosRemovidos, [1001]);
    assert.deepStrictEqual(fakeSapiens.getRowsForPedido(1001).map((row) => [row.CODCAR, row.POSCAR]), [[0, 0]]);
    assert.strictEqual(fakeSapiens.getHistoricos().length, 1);
  });

  it('WDOG-09/13 remove vínculo em tick posterior quando o peso aberto cresce sem confirmar', async () => {
    const carga = buildCarga();
    const stageRepository = new InMemoryPedidoStageRepository();
    const fakeSapiens = new FakeSapiens({
      cargas: [carga],
      rows: [buildRow({ NUM_PED: '1001', SITPED: 4, PESO: 100 })],
      historicos: [
        new HistoricoPesoPedido(1001, 100, carga.codCar, new Date('2026-08-20T08:00:00.000Z')),
      ],
    });
    let currentTime = new Date('2026-08-20T10:00:00.000Z');
    const service = new PedidoStageWatchdogService({
      pedidosRepository: fakeSapiens,
      cargoRepository: fakeSapiens,
      stageRepository,
      logMovimentacaoRepository: new InMemoryLogMovimentacaoCargaRepository(),
      now: () => currentTime,
    });

    await service.processarCarga(carga);
    fakeSapiens.updateItemWeight(1001, '001', 100.001);
    currentTime = new Date('2026-08-20T10:02:00.000Z');
    const result = await service.processarCarga(carga);

    assert.deepStrictEqual(result.pedidosRemovidos, [1001]);
    assert.deepStrictEqual(fakeSapiens.getRowsForPedido(1001).map((row) => [row.CODCAR, row.POSCAR]), [[0, 0]]);
    assert.strictEqual(fakeSapiens.getHistoricos().length, 1);
  });

  it('WDOG-10 remove por tempo apenas quando acumulado passa de quatro horas', async () => {
    const carga = buildCarga();
    const stageRepository = new InMemoryPedidoStageRepository();
    const fakeSapiens = new FakeSapiens({
      cargas: [carga],
      rows: [buildRow({ NUM_PED: '1001', SITPED: 4, PESO: 100 })],
      historicos: [
        new HistoricoPesoPedido(1001, 100, carga.codCar, new Date('2026-08-20T08:00:00.000Z')),
      ],
    });
    let currentTime = new Date('2026-08-20T10:00:00.000Z');
    const service = new PedidoStageWatchdogService({
      pedidosRepository: fakeSapiens,
      cargoRepository: fakeSapiens,
      stageRepository,
      logMovimentacaoRepository: new InMemoryLogMovimentacaoCargaRepository(),
      now: () => currentTime,
    });

    await service.processarCarga(carga);
    currentTime = new Date('2026-08-20T14:00:00.000Z');
    const exactLimitResult = await service.processarCarga(carga);
    currentTime = new Date('2026-08-20T14:00:00.001Z');
    const overLimitResult = await service.processarCarga(carga);

    assert.deepStrictEqual(exactLimitResult.pedidosRemovidos, []);
    assert.deepStrictEqual(overLimitResult.pedidosRemovidos, [1001]);
    assert.deepStrictEqual(fakeSapiens.getRowsForPedido(1001).map((row) => [row.CODCAR, row.POSCAR]), [[0, 0]]);
  });

  it('WDOG-11/12 pausa no primeiro tick confirmado e zera no segundo tick confirmado consecutivo', async () => {
    const carga = buildCarga();
    const stageRepository = new InMemoryPedidoStageRepository();
    const fakeSapiens = new FakeSapiens({
      cargas: [carga],
      rows: [buildRow({ NUM_PED: '1001', SITPED: 4, PESO: 100 })],
      historicos: [
        new HistoricoPesoPedido(1001, 100, carga.codCar, new Date('2026-08-20T08:00:00.000Z')),
      ],
    });
    let currentTime = new Date('2026-08-20T10:00:00.000Z');
    const service = new PedidoStageWatchdogService({
      pedidosRepository: fakeSapiens,
      cargoRepository: fakeSapiens,
      stageRepository,
      logMovimentacaoRepository: new InMemoryLogMovimentacaoCargaRepository(),
      now: () => currentTime,
    });

    await service.processarCarga(carga);
    fakeSapiens.setPedidoSituacao(1001, 1);
    currentTime = new Date('2026-08-20T11:00:00.000Z');
    await service.processarCarga(carga);
    const pausedStage = stageRepository.all()[0];

    assert.strictEqual(pausedStage.openAccumulatedMs, 3_600_000);
    assert.strictEqual(pausedStage.stageStartedAt, null);
    assert.strictEqual(pausedStage.pausedAt?.toISOString(), currentTime.toISOString());
    assert.strictEqual(pausedStage.lastObservedSitPed, 1);

    currentTime = new Date('2026-08-20T11:02:00.000Z');
    await service.processarCarga(carga);
    const resetStage = stageRepository.all()[0];

    assert.strictEqual(resetStage.openAccumulatedMs, 0);
    assert.strictEqual(resetStage.stageStartedAt, null);
    assert.strictEqual(resetStage.pausedAt, null);
    assert.strictEqual(resetStage.lastObservedSitPed, 1);
  });

  it('WDOG-14 restaura posição salva quando retorna confirmado com mesmo peso e sem novo pedido', async () => {
    const carga = buildCarga();
    const stageRepository = new InMemoryPedidoStageRepository();
    const fakeSapiens = new FakeSapiens({
      cargas: [carga],
      rows: [
        buildRow({ NUM_PED: '1001', SITPED: 4, POSCAR: 2, PESO: 100 }),
        buildRow({ NUM_PED: '2002', SITPED: 1, POSCAR: 1, PESO: 50 }),
      ],
      historicos: [
        new HistoricoPesoPedido(1001, 100, carga.codCar, new Date('2026-08-20T08:00:00.000Z')),
      ],
    });
    const service = new PedidoStageWatchdogService({
      pedidosRepository: fakeSapiens,
      cargoRepository: fakeSapiens,
      stageRepository,
      logMovimentacaoRepository: new InMemoryLogMovimentacaoCargaRepository(),
      now: () => new Date('2026-08-20T10:00:00.000Z'),
    });

    await service.processarCarga(carga);
    fakeSapiens.setPedidoSituacao(1001, 1);
    await service.processarCarga(carga);

    assert.deepStrictEqual(fakeSapiens.getRowsForPedido(1001).map((row) => [row.CODCAR, row.POSCAR]), [[10, 2]]);
    assert.strictEqual(fakeSapiens.getWriteCounts().pedidosCargaAtualizados, 1);
    assert.strictEqual(fakeSapiens.getWriteCounts().historicosCriados, 0);
  });

  it('WDOG-15 coloca no fim quando retorna confirmado e entrou novo pedido confirmado', async () => {
    const carga = buildCarga();
    const stageRepository = new InMemoryPedidoStageRepository();
    const fakeSapiens = new FakeSapiens({
      cargas: [carga],
      rows: [
        buildRow({ NUM_PED: '1001', SITPED: 4, POSCAR: 2, PESO: 100 }),
        buildRow({ NUM_PED: '2002', SITPED: 1, POSCAR: 1, PESO: 50 }),
      ],
      historicos: [
        new HistoricoPesoPedido(1001, 100, carga.codCar, new Date('2026-08-20T08:00:00.000Z')),
      ],
    });
    const service = new PedidoStageWatchdogService({
      pedidosRepository: fakeSapiens,
      cargoRepository: fakeSapiens,
      stageRepository,
      logMovimentacaoRepository: new InMemoryLogMovimentacaoCargaRepository(),
      now: () => new Date('2026-08-20T10:00:00.000Z'),
    });

    await service.processarCarga(carga);
    fakeSapiens.addRow(buildRow({ NUM_PED: '3003', SITPED: 1, CODCAR: 10, POSCAR: 3, PESO: 70 }));
    fakeSapiens.setPedidoSituacao(1001, 1);
    await service.processarCarga(carga);

    assert.deepStrictEqual(fakeSapiens.getRowsForPedido(1001).map((row) => [row.CODCAR, row.POSCAR]), [[10, 4]]);
    assert.strictEqual(fakeSapiens.getWriteCounts().historicosCriados, 0);
  });

  it('WDOG-16 coloca no fim e grava histórico quando retorna confirmado com peso diferente que cabe', async () => {
    const carga = buildCarga();
    const stageRepository = new InMemoryPedidoStageRepository();
    const fakeSapiens = new FakeSapiens({
      cargas: [carga],
      rows: [
        buildRow({ NUM_PED: '1001', SITPED: 4, POSCAR: 2, PESO: 100 }),
        buildRow({ NUM_PED: '2002', SITPED: 1, POSCAR: 1, PESO: 50 }),
        buildRow({ NUM_PED: '3003', SITPED: 1, POSCAR: 3, PESO: 70 }),
      ],
      historicos: [
        new HistoricoPesoPedido(1001, 100, carga.codCar, new Date('2026-08-20T08:00:00.000Z')),
      ],
    });
    const service = new PedidoStageWatchdogService({
      pedidosRepository: fakeSapiens,
      cargoRepository: fakeSapiens,
      stageRepository,
      logMovimentacaoRepository: new InMemoryLogMovimentacaoCargaRepository(),
      now: () => new Date('2026-08-20T10:00:00.000Z'),
    });

    await service.processarCarga(carga);
    fakeSapiens.updateItemWeight(1001, '001', 90);
    fakeSapiens.setPedidoSituacao(1001, 1);
    await service.processarCarga(carga);

    assert.deepStrictEqual(fakeSapiens.getRowsForPedido(1001).map((row) => [row.CODCAR, row.POSCAR]), [[10, 4]]);
    assert.strictEqual(fakeSapiens.getWriteCounts().historicosCriados, 1);
    assert.strictEqual(fakeSapiens.getHistoricos().at(-1)?.peso, 90);
  });

  it('WDOG-17/18 remove vínculo e não grava histórico quando retorno confirmado não cabe', async () => {
    const carga = buildCarga();
    carga.pesoMaximo = 120;
    const stageRepository = new InMemoryPedidoStageRepository();
    const fakeSapiens = new FakeSapiens({
      cargas: [carga],
      rows: [
        buildRow({ NUM_PED: '1001', SITPED: 4, POSCAR: 2, PESO: 100 }),
        buildRow({ NUM_PED: '2002', SITPED: 1, POSCAR: 1, PESO: 50 }),
        buildRow({ NUM_PED: '3003', SITPED: 1, POSCAR: 3, PESO: 80 }),
      ],
      historicos: [
        new HistoricoPesoPedido(1001, 100, carga.codCar, new Date('2026-08-20T08:00:00.000Z')),
      ],
    });
    const service = new PedidoStageWatchdogService({
      pedidosRepository: fakeSapiens,
      cargoRepository: fakeSapiens,
      stageRepository,
      logMovimentacaoRepository: new InMemoryLogMovimentacaoCargaRepository(),
      now: () => new Date('2026-08-20T10:00:00.000Z'),
    });

    await service.processarCarga(carga);
    fakeSapiens.setPedidoSituacao(1001, 1);
    const result = await service.processarCarga(carga);

    assert.deepStrictEqual(result.pedidosRemovidos, [1001]);
    assert.deepStrictEqual(fakeSapiens.getRowsForPedido(1001).map((row) => [row.CODCAR, row.POSCAR]), [[0, 0]]);
    assert.strictEqual(fakeSapiens.getWriteCounts().historicosCriados, 0);
    assert.strictEqual(fakeSapiens.getHistoricos().at(-1)?.peso, 100);
  });

  it('WDOG-18 mantém vínculo e histórico confirmado quando peso cai durante stage', async () => {
    const carga = buildCarga();
    const stageRepository = new InMemoryPedidoStageRepository();
    const fakeSapiens = new FakeSapiens({
      cargas: [carga],
      rows: [buildRow({ NUM_PED: '1001', SITPED: 4, PESO: 100 })],
      historicos: [
        new HistoricoPesoPedido(1001, 100, carga.codCar, new Date('2026-08-20T08:00:00.000Z')),
      ],
    });
    const service = new PedidoStageWatchdogService({
      pedidosRepository: fakeSapiens,
      cargoRepository: fakeSapiens,
      stageRepository,
      logMovimentacaoRepository: new InMemoryLogMovimentacaoCargaRepository(),
      now: () => new Date('2026-08-20T10:00:00.000Z'),
    });

    await service.processarCarga(carga);
    fakeSapiens.updateItemWeight(1001, '001', 90);
    const result = await service.processarCarga(carga);

    assert.deepStrictEqual(result.pedidosRemovidos, []);
    assert.deepStrictEqual(fakeSapiens.getRowsForPedido(1001).map((row) => [row.CODCAR, row.POSCAR]), [[10, 2]]);
    assert.strictEqual(fakeSapiens.getWriteCounts().historicosCriados, 0);
    assert.strictEqual(fakeSapiens.getHistoricos().at(-1)?.peso, 100);
  });

  it('WDOG-21/22 no fechamento remove pedido ainda em stage para omitir da foto', async () => {
    const carga = buildCarga();
    const fakeSapiens = new FakeSapiens({
      cargas: [carga],
      rows: [
        buildRow({ NUM_PED: '1001', SITPED: 4, POSCAR: 2, PESO: 100 }),
        buildRow({ NUM_PED: '2002', SITPED: 1, POSCAR: 1, PESO: 50 }),
      ],
    });
    const service = new PedidoStageWatchdogService({
      pedidosRepository: fakeSapiens,
      cargoRepository: fakeSapiens,
      logMovimentacaoRepository: new InMemoryLogMovimentacaoCargaRepository(),
    });

    const result = await service.processarFechamento(carga);

    assert.deepStrictEqual(result.pedidosEmStage, [1001]);
    assert.deepStrictEqual(result.pedidosRemovidos, [1001]);
    assert.deepStrictEqual(fakeSapiens.getRowsForPedido(1001).map((row) => [row.CODCAR, row.POSCAR]), [[0, 0]]);
    assert.deepStrictEqual(fakeSapiens.getRowsForPedido(2002).map((row) => [row.CODCAR, row.POSCAR]), [[10, 1]]);
  });

  it('WDOG-23 não limpa vínculos quando a leitura do Sapiens falha', async () => {
    const carga = buildCarga();
    const expected = new Error('falha Sapiens');
    const pedidosRepository = {
      ...buildStageOnlyPedidosRepository([]),
      getPedidosStageByCarga: async () => {
        throw expected;
      },
    };
    const updatePedidoCarga = mock.fn(async () => {});
    const service = new PedidoStageWatchdogService({
      pedidosRepository,
      cargoRepository: { updatePedidoCarga },
    });

    await assert.rejects(
      async () => service.processarFechamento(carga),
      expected,
    );

    assert.strictEqual(updatePedidoCarga.mock.calls.length, 0);
  });

  it('WDOG-25 não emite limpeza redundante quando usu_codcar já é zero', async () => {
    const carga = buildCarga();
    const updatePedidoCarga = mock.fn(async () => {});
    const service = new PedidoStageWatchdogService({
      pedidosRepository: buildStageOnlyPedidosRepository([
        { numPed: 1001, peso: 100, codCar: 0, posCar: 0, sitPed: 4 },
      ]),
      cargoRepository: { updatePedidoCarga },
    });

    const result = await service.processarFechamento(carga);

    assert.deepStrictEqual(result.pedidosEmStage, [1001]);
    assert.deepStrictEqual(result.pedidosRemovidos, []);
    assert.strictEqual(updatePedidoCarga.mock.calls.length, 0);
  });

  it('grava ENTROU_EM_STAGE na primeira linha e não grava no tick seguinte com o mesmo sitped e peso', async () => {
    const carga = buildCarga();
    const stageRepository = new InMemoryPedidoStageRepository();
    const log = new InMemoryLogMovimentacaoCargaRepository();
    const fakeSapiens = new FakeSapiens({
      cargas: [carga],
      rows: [buildRow({ NUM_PED: '1001', SITPED: 4, POSCAR: 2, PESO: 100 })],
      historicos: [
        new HistoricoPesoPedido(1001, 100, carga.codCar, new Date('2026-08-20T08:00:00.000Z')),
      ],
    });
    let currentTime = new Date('2026-08-20T10:00:00.000Z');
    const service = new PedidoStageWatchdogService({
      pedidosRepository: fakeSapiens,
      cargoRepository: fakeSapiens,
      stageRepository,
      logMovimentacaoRepository: log,
      now: () => currentTime,
    });

    await service.processarCarga(carga);
    currentTime = new Date('2026-08-20T10:02:00.000Z');
    await service.processarCarga(carga);

    const trilha = await log.listByPedido(1001);
    assert.deepStrictEqual(trilha.map(decisaoSemId), [
      {
        codCar: 10,
        numPed: 1001,
        ocorridoEm: new Date('2026-08-20T10:00:00.000Z'),
        origem: 'WATCHDOG',
        usuarioId: null,
        role: null,
        motivo: 'ENTROU_EM_STAGE',
        sitpedAntes: null,
        sitpedAgora: 4,
        pesoConfirmado: 100,
        pesoObservado: 100,
        posCarAntes: 2,
        posCarAgora: 2,
        codCarDestino: null,
      },
    ]);
  });

  it('grava SAIU_POR_PESO_ABERTO quando o peso ao vivo supera o confirmado na primeira leitura', async () => {
    const carga = buildCarga();
    const log = new InMemoryLogMovimentacaoCargaRepository();
    const agora = new Date('2026-08-20T10:00:00.000Z');
    const fakeSapiens = new FakeSapiens({
      cargas: [carga],
      rows: [buildRow({ NUM_PED: '1001', SITPED: 4, POSCAR: 2, PESO: 100.001 })],
      historicos: [
        new HistoricoPesoPedido(1001, 100, carga.codCar, new Date('2026-08-20T08:00:00.000Z')),
      ],
    });
    const service = new PedidoStageWatchdogService({
      pedidosRepository: fakeSapiens,
      cargoRepository: fakeSapiens,
      stageRepository: new InMemoryPedidoStageRepository(),
      logMovimentacaoRepository: log,
      now: () => agora,
    });

    await service.processarCarga(carga);

    const trilha = await log.listByPedido(1001);
    const saiu = trilha.find((linha) => linha.motivo === 'SAIU_POR_PESO_ABERTO');
    assert.ok(saiu);
    assert.deepStrictEqual(decisaoSemId(saiu), {
      codCar: 10,
      numPed: 1001,
      ocorridoEm: agora,
      origem: 'WATCHDOG',
      usuarioId: null,
      role: null,
      motivo: 'SAIU_POR_PESO_ABERTO',
      sitpedAntes: null,
      sitpedAgora: 4,
      pesoConfirmado: 100,
      pesoObservado: 100.001,
      posCarAntes: 2,
      posCarAgora: 0,
      codCarDestino: null,
    });
    assert.deepStrictEqual(
      trilha.map((linha) => linha.motivo),
      ['ENTROU_EM_STAGE', 'SAIU_POR_PESO_ABERTO'],
    );
  });

  it('grava SAIU_POR_PESO_ABERTO quando o peso ao vivo supera o observado em tick posterior', async () => {
    const carga = buildCarga();
    const log = new InMemoryLogMovimentacaoCargaRepository();
    const fakeSapiens = new FakeSapiens({
      cargas: [carga],
      rows: [buildRow({ NUM_PED: '1001', SITPED: 4, POSCAR: 2, PESO: 100 })],
      historicos: [
        new HistoricoPesoPedido(1001, 100, carga.codCar, new Date('2026-08-20T08:00:00.000Z')),
      ],
    });
    let currentTime = new Date('2026-08-20T10:00:00.000Z');
    const service = new PedidoStageWatchdogService({
      pedidosRepository: fakeSapiens,
      cargoRepository: fakeSapiens,
      stageRepository: new InMemoryPedidoStageRepository(),
      logMovimentacaoRepository: log,
      now: () => currentTime,
    });

    await service.processarCarga(carga);
    fakeSapiens.updateItemWeight(1001, '001', 100.001);
    currentTime = new Date('2026-08-20T10:02:00.000Z');
    await service.processarCarga(carga);

    const trilha = await log.listByPedido(1001);
    const saiu = trilha.find((linha) => linha.motivo === 'SAIU_POR_PESO_ABERTO');
    assert.ok(saiu);
    assert.deepStrictEqual(decisaoSemId(saiu), {
      codCar: 10,
      numPed: 1001,
      ocorridoEm: new Date('2026-08-20T10:02:00.000Z'),
      origem: 'WATCHDOG',
      usuarioId: null,
      role: null,
      motivo: 'SAIU_POR_PESO_ABERTO',
      sitpedAntes: 4,
      sitpedAgora: 4,
      pesoConfirmado: 100,
      pesoObservado: 100.001,
      posCarAntes: 2,
      posCarAgora: 0,
      codCarDestino: null,
    });
    assert.deepStrictEqual(
      trilha.map((linha) => linha.motivo),
      ['SAIU_POR_PESO_ABERTO', 'ENTROU_EM_STAGE'],
    );
  });

  it('grava SAIU_POR_TEMPO só quando o acumulado passa de quatro horas', async () => {
    const carga = buildCarga();
    const log = new InMemoryLogMovimentacaoCargaRepository();
    const fakeSapiens = new FakeSapiens({
      cargas: [carga],
      rows: [buildRow({ NUM_PED: '1001', SITPED: 4, POSCAR: 2, PESO: 100 })],
      historicos: [
        new HistoricoPesoPedido(1001, 100, carga.codCar, new Date('2026-08-20T08:00:00.000Z')),
      ],
    });
    let currentTime = new Date('2026-08-20T10:00:00.000Z');
    const service = new PedidoStageWatchdogService({
      pedidosRepository: fakeSapiens,
      cargoRepository: fakeSapiens,
      stageRepository: new InMemoryPedidoStageRepository(),
      logMovimentacaoRepository: log,
      now: () => currentTime,
    });

    await service.processarCarga(carga);
    currentTime = new Date('2026-08-20T14:00:00.000Z');
    await service.processarCarga(carga);
    currentTime = new Date('2026-08-20T14:00:00.001Z');
    await service.processarCarga(carga);

    const trilha = await log.listByPedido(1001);
    const saiu = trilha.find((linha) => linha.motivo === 'SAIU_POR_TEMPO');
    assert.ok(saiu);
    assert.deepStrictEqual(decisaoSemId(saiu), {
      codCar: 10,
      numPed: 1001,
      ocorridoEm: new Date('2026-08-20T14:00:00.001Z'),
      origem: 'WATCHDOG',
      usuarioId: null,
      role: null,
      motivo: 'SAIU_POR_TEMPO',
      sitpedAntes: 4,
      sitpedAgora: 4,
      pesoConfirmado: 100,
      pesoObservado: 100,
      posCarAntes: 2,
      posCarAgora: 0,
      codCarDestino: null,
    });
    assert.deepStrictEqual(
      trilha.map((linha) => linha.motivo),
      ['SAIU_POR_TEMPO', 'ENTROU_EM_STAGE'],
    );
  });

  it('grava VOLTOU_POSICAO e PAUSOU_STAGE quando volta confirmado com o mesmo peso e sem pedido novo', async () => {
    const carga = buildCarga();
    const log = new InMemoryLogMovimentacaoCargaRepository();
    const fakeSapiens = new FakeSapiens({
      cargas: [carga],
      rows: [
        buildRow({ NUM_PED: '1001', SITPED: 4, POSCAR: 2, PESO: 100 }),
        buildRow({ NUM_PED: '2002', SITPED: 1, POSCAR: 1, PESO: 50 }),
      ],
      historicos: [
        new HistoricoPesoPedido(1001, 100, carga.codCar, new Date('2026-08-20T08:00:00.000Z')),
      ],
    });
    let currentTime = new Date('2026-08-20T10:00:00.000Z');
    const service = new PedidoStageWatchdogService({
      pedidosRepository: fakeSapiens,
      cargoRepository: fakeSapiens,
      stageRepository: new InMemoryPedidoStageRepository(),
      logMovimentacaoRepository: log,
      now: () => currentTime,
    });

    await service.processarCarga(carga);
    fakeSapiens.setPedidoSituacao(1001, 1);
    currentTime = new Date('2026-08-20T11:00:00.000Z');
    await service.processarCarga(carga);

    const trilha = await log.listByPedido(1001);
    const voltou = trilha.find((linha) => linha.motivo === 'VOLTOU_POSICAO');
    const pausou = trilha.find((linha) => linha.motivo === 'PAUSOU_STAGE');
    assert.ok(voltou);
    assert.ok(pausou);
    assert.deepStrictEqual(decisaoSemId(voltou), {
      codCar: 10,
      numPed: 1001,
      ocorridoEm: new Date('2026-08-20T11:00:00.000Z'),
      origem: 'WATCHDOG',
      usuarioId: null,
      role: null,
      motivo: 'VOLTOU_POSICAO',
      sitpedAntes: 4,
      sitpedAgora: 1,
      pesoConfirmado: 100,
      pesoObservado: 100,
      posCarAntes: 2,
      posCarAgora: 2,
      codCarDestino: null,
    });
    assert.deepStrictEqual(decisaoSemId(pausou), {
      codCar: 10,
      numPed: 1001,
      ocorridoEm: new Date('2026-08-20T11:00:00.000Z'),
      origem: 'WATCHDOG',
      usuarioId: null,
      role: null,
      motivo: 'PAUSOU_STAGE',
      sitpedAntes: 4,
      sitpedAgora: 1,
      pesoConfirmado: 100,
      pesoObservado: 100,
      posCarAntes: 2,
      posCarAgora: 2,
      codCarDestino: null,
    });
  });

  it('grava RESETOU_RELÓGIO no segundo tick confirmado e nada no tick seguinte com o mesmo sitped e peso', async () => {
    const carga = buildCarga();
    const log = new InMemoryLogMovimentacaoCargaRepository();
    const fakeSapiens = new FakeSapiens({
      cargas: [carga],
      rows: [buildRow({ NUM_PED: '1001', SITPED: 4, POSCAR: 2, PESO: 100 })],
      historicos: [
        new HistoricoPesoPedido(1001, 100, carga.codCar, new Date('2026-08-20T08:00:00.000Z')),
      ],
    });
    let currentTime = new Date('2026-08-20T10:00:00.000Z');
    const service = new PedidoStageWatchdogService({
      pedidosRepository: fakeSapiens,
      cargoRepository: fakeSapiens,
      stageRepository: new InMemoryPedidoStageRepository(),
      logMovimentacaoRepository: log,
      now: () => currentTime,
    });

    await service.processarCarga(carga);
    fakeSapiens.setPedidoSituacao(1001, 1);
    currentTime = new Date('2026-08-20T11:00:00.000Z');
    await service.processarCarga(carga);
    currentTime = new Date('2026-08-20T11:02:00.000Z');
    await service.processarCarga(carga);
    currentTime = new Date('2026-08-20T11:04:00.000Z');
    await service.processarCarga(carga);

    const trilha = await log.listByPedido(1001);
    const resetou = trilha.filter((linha) => linha.motivo === 'RESETOU_RELÓGIO');
    assert.strictEqual(resetou.length, 1);
    assert.deepStrictEqual(decisaoSemId(resetou[0]), {
      codCar: 10,
      numPed: 1001,
      ocorridoEm: new Date('2026-08-20T11:02:00.000Z'),
      origem: 'WATCHDOG',
      usuarioId: null,
      role: null,
      motivo: 'RESETOU_RELÓGIO',
      sitpedAntes: 1,
      sitpedAgora: 1,
      pesoConfirmado: 100,
      pesoObservado: 100,
      posCarAntes: 2,
      posCarAgora: 2,
      codCarDestino: null,
    });
  });

  it('grava FOI_PARA_O_FIM quando volta confirmado e entrou pedido confirmado novo', async () => {
    const carga = buildCarga();
    const log = new InMemoryLogMovimentacaoCargaRepository();
    const fakeSapiens = new FakeSapiens({
      cargas: [carga],
      rows: [
        buildRow({ NUM_PED: '1001', SITPED: 4, POSCAR: 2, PESO: 100 }),
        buildRow({ NUM_PED: '2002', SITPED: 1, POSCAR: 1, PESO: 50 }),
      ],
      historicos: [
        new HistoricoPesoPedido(1001, 100, carga.codCar, new Date('2026-08-20T08:00:00.000Z')),
      ],
    });
    const service = new PedidoStageWatchdogService({
      pedidosRepository: fakeSapiens,
      cargoRepository: fakeSapiens,
      stageRepository: new InMemoryPedidoStageRepository(),
      logMovimentacaoRepository: log,
      now: () => new Date('2026-08-20T10:00:00.000Z'),
    });

    await service.processarCarga(carga);
    fakeSapiens.addRow(buildRow({ NUM_PED: '3003', SITPED: 1, CODCAR: 10, POSCAR: 3, PESO: 70 }));
    fakeSapiens.setPedidoSituacao(1001, 1);
    await service.processarCarga(carga);

    const trilha = await log.listByPedido(1001);
    const foi = trilha.find((linha) => linha.motivo === 'FOI_PARA_O_FIM');
    const pausou = trilha.find((linha) => linha.motivo === 'PAUSOU_STAGE');
    assert.ok(foi);
    assert.ok(pausou);
    assert.deepStrictEqual(decisaoSemId(foi), {
      codCar: 10,
      numPed: 1001,
      ocorridoEm: new Date('2026-08-20T10:00:00.000Z'),
      origem: 'WATCHDOG',
      usuarioId: null,
      role: null,
      motivo: 'FOI_PARA_O_FIM',
      sitpedAntes: 4,
      sitpedAgora: 1,
      pesoConfirmado: 100,
      pesoObservado: 100,
      posCarAntes: 2,
      posCarAgora: 4,
      codCarDestino: null,
    });
    assert.strictEqual(pausou.posCarAntes, 4);
    assert.strictEqual(pausou.posCarAgora, 4);
  });

  it('grava FOI_PARA_O_FIM quando volta confirmado com peso diferente que ainda cabe', async () => {
    const carga = buildCarga();
    const log = new InMemoryLogMovimentacaoCargaRepository();
    const fakeSapiens = new FakeSapiens({
      cargas: [carga],
      rows: [
        buildRow({ NUM_PED: '1001', SITPED: 4, POSCAR: 2, PESO: 100 }),
        buildRow({ NUM_PED: '2002', SITPED: 1, POSCAR: 1, PESO: 50 }),
        buildRow({ NUM_PED: '3003', SITPED: 1, POSCAR: 3, PESO: 70 }),
      ],
      historicos: [
        new HistoricoPesoPedido(1001, 100, carga.codCar, new Date('2026-08-20T08:00:00.000Z')),
      ],
    });
    const service = new PedidoStageWatchdogService({
      pedidosRepository: fakeSapiens,
      cargoRepository: fakeSapiens,
      stageRepository: new InMemoryPedidoStageRepository(),
      logMovimentacaoRepository: log,
      now: () => new Date('2026-08-20T10:00:00.000Z'),
    });

    await service.processarCarga(carga);
    fakeSapiens.updateItemWeight(1001, '001', 90);
    fakeSapiens.setPedidoSituacao(1001, 1);
    await service.processarCarga(carga);

    const trilha = await log.listByPedido(1001);
    const foi = trilha.find((linha) => linha.motivo === 'FOI_PARA_O_FIM');
    assert.ok(foi);
    assert.deepStrictEqual(decisaoSemId(foi), {
      codCar: 10,
      numPed: 1001,
      ocorridoEm: new Date('2026-08-20T10:00:00.000Z'),
      origem: 'WATCHDOG',
      usuarioId: null,
      role: null,
      motivo: 'FOI_PARA_O_FIM',
      sitpedAntes: 4,
      sitpedAgora: 1,
      pesoConfirmado: 100,
      pesoObservado: 90,
      posCarAntes: 2,
      posCarAgora: 4,
      codCarDestino: null,
    });
    assert.strictEqual(fakeSapiens.getWriteCounts().historicosCriados, 1);
  });

  it('grava SAIU_POR_CAPACIDADE quando o retorno confirmado não cabe na carga', async () => {
    const carga = buildCarga();
    carga.pesoMaximo = 120;
    const log = new InMemoryLogMovimentacaoCargaRepository();
    const fakeSapiens = new FakeSapiens({
      cargas: [carga],
      rows: [
        buildRow({ NUM_PED: '1001', SITPED: 4, POSCAR: 2, PESO: 100 }),
        buildRow({ NUM_PED: '2002', SITPED: 1, POSCAR: 1, PESO: 50 }),
        buildRow({ NUM_PED: '3003', SITPED: 1, POSCAR: 3, PESO: 80 }),
      ],
      historicos: [
        new HistoricoPesoPedido(1001, 100, carga.codCar, new Date('2026-08-20T08:00:00.000Z')),
      ],
    });
    const service = new PedidoStageWatchdogService({
      pedidosRepository: fakeSapiens,
      cargoRepository: fakeSapiens,
      stageRepository: new InMemoryPedidoStageRepository(),
      logMovimentacaoRepository: log,
      now: () => new Date('2026-08-20T10:00:00.000Z'),
    });

    await service.processarCarga(carga);
    fakeSapiens.setPedidoSituacao(1001, 1);
    await service.processarCarga(carga);

    const trilha = await log.listByPedido(1001);
    const saiu = trilha.find((linha) => linha.motivo === 'SAIU_POR_CAPACIDADE');
    const pausou = trilha.find((linha) => linha.motivo === 'PAUSOU_STAGE');
    assert.ok(saiu);
    assert.ok(pausou);
    assert.deepStrictEqual(decisaoSemId(saiu), {
      codCar: 10,
      numPed: 1001,
      ocorridoEm: new Date('2026-08-20T10:00:00.000Z'),
      origem: 'WATCHDOG',
      usuarioId: null,
      role: null,
      motivo: 'SAIU_POR_CAPACIDADE',
      sitpedAntes: 4,
      sitpedAgora: 1,
      pesoConfirmado: 100,
      pesoObservado: 100,
      posCarAntes: 2,
      posCarAgora: 0,
      codCarDestino: null,
    });
    assert.strictEqual(pausou.posCarAntes, 0);
    assert.strictEqual(pausou.posCarAgora, 0);
    assert.strictEqual(fakeSapiens.getWriteCounts().historicosCriados, 0);
  });

  it('não grava a saída quando o ERP recusa zerar usu_codcar', async () => {
    const carga = buildCarga();
    const log = new InMemoryLogMovimentacaoCargaRepository();
    const fakeSapiens = new FakeSapiens({
      cargas: [carga],
      rows: [buildRow({ NUM_PED: '1001', SITPED: 4, POSCAR: 2, PESO: 100.001 })],
      historicos: [
        new HistoricoPesoPedido(1001, 100, carga.codCar, new Date('2026-08-20T08:00:00.000Z')),
      ],
    });
    const service = new PedidoStageWatchdogService({
      pedidosRepository: fakeSapiens,
      cargoRepository: {
        updatePedidoCarga: async () => {
          throw new Error('erp indisponível');
        },
      },
      stageRepository: new InMemoryPedidoStageRepository(),
      logMovimentacaoRepository: log,
      now: () => new Date('2026-08-20T10:00:00.000Z'),
    });

    await assert.rejects(() => service.processarCarga(carga), /erp indisponível/);

    const trilha = await log.listByPedido(1001);
    assert.deepStrictEqual(
      trilha.map((linha) => linha.motivo),
      ['ENTROU_EM_STAGE'],
    );
  });

  it('não grava volta nem pausa quando o ERP recusa a reposição', async () => {
    const carga = buildCarga();
    const log = new InMemoryLogMovimentacaoCargaRepository();
    const fakeSapiens = new FakeSapiens({
      cargas: [carga],
      rows: [
        buildRow({ NUM_PED: '1001', SITPED: 4, POSCAR: 2, PESO: 100 }),
        buildRow({ NUM_PED: '2002', SITPED: 1, POSCAR: 1, PESO: 50 }),
      ],
      historicos: [
        new HistoricoPesoPedido(1001, 100, carga.codCar, new Date('2026-08-20T08:00:00.000Z')),
      ],
    });
    let falhar = false;
    const service = new PedidoStageWatchdogService({
      pedidosRepository: fakeSapiens,
      cargoRepository: {
        updatePedidoCarga: async (numPed: number, codCar: number, posCar: number) => {
          if (falhar) {
            throw new Error('erp indisponível');
          }
          await fakeSapiens.updatePedidoCarga(numPed, codCar, posCar);
        },
      },
      stageRepository: new InMemoryPedidoStageRepository(),
      logMovimentacaoRepository: log,
      now: () => new Date('2026-08-20T10:00:00.000Z'),
    });

    await service.processarCarga(carga);
    falhar = true;
    fakeSapiens.setPedidoSituacao(1001, 1);

    await assert.rejects(() => service.processarCarga(carga), /erp indisponível/);

    const trilha = await log.listByPedido(1001);
    assert.deepStrictEqual(
      trilha.map((linha) => linha.motivo),
      ['ENTROU_EM_STAGE'],
    );
  });

  it('não grava log quando o peso cai e o sitped do stage continua o mesmo', async () => {
    const carga = buildCarga();
    const log = new InMemoryLogMovimentacaoCargaRepository();
    const fakeSapiens = new FakeSapiens({
      cargas: [carga],
      rows: [buildRow({ NUM_PED: '1001', SITPED: 4, POSCAR: 2, PESO: 100 })],
      historicos: [
        new HistoricoPesoPedido(1001, 100, carga.codCar, new Date('2026-08-20T08:00:00.000Z')),
      ],
    });
    const service = new PedidoStageWatchdogService({
      pedidosRepository: fakeSapiens,
      cargoRepository: fakeSapiens,
      stageRepository: new InMemoryPedidoStageRepository(),
      logMovimentacaoRepository: log,
      now: () => new Date('2026-08-20T10:00:00.000Z'),
    });

    await service.processarCarga(carga);
    fakeSapiens.updateItemWeight(1001, '001', 90);
    await service.processarCarga(carga);

    const trilha = await log.listByPedido(1001);
    assert.deepStrictEqual(
      trilha.map((linha) => linha.motivo),
      ['ENTROU_EM_STAGE'],
    );
  });

  it('não grava decisão de stage no fechamento da carga', async () => {
    const carga = buildCarga();
    const log = new InMemoryLogMovimentacaoCargaRepository();
    const fakeSapiens = new FakeSapiens({
      cargas: [carga],
      rows: [buildRow({ NUM_PED: '1001', SITPED: 4, POSCAR: 2, PESO: 100 })],
    });
    const service = new PedidoStageWatchdogService({
      pedidosRepository: fakeSapiens,
      cargoRepository: fakeSapiens,
      logMovimentacaoRepository: log,
    });

    await service.processarFechamento(carga);

    const trilha = await log.listByPedido(1001);
    assert.deepStrictEqual(
      trilha.map((linha) => linha.motivo),
      ['SAIU_NO_FECHAMENTO'],
    );
  });

  it('grava SAIU_NO_FECHAMENTO para o pedido tirado no fechamento com quem fechou', async () => {
    const carga = buildCarga();
    const log = new InMemoryLogMovimentacaoCargaRepository();
    const agora = new Date('2026-08-20T12:00:00.000Z');
    const fakeSapiens = new FakeSapiens({
      cargas: [carga],
      rows: [
        buildRow({ NUM_PED: '1001', SITPED: 4, POSCAR: 2, PESO: 100 }),
        buildRow({ NUM_PED: '2002', SITPED: 1, POSCAR: 1, PESO: 50 }),
      ],
      historicos: [
        new HistoricoPesoPedido(1001, 80, carga.codCar, new Date('2026-08-20T08:00:00.000Z')),
      ],
    });
    const service = new PedidoStageWatchdogService({
      pedidosRepository: fakeSapiens,
      cargoRepository: fakeSapiens,
      logMovimentacaoRepository: log,
      now: () => agora,
    });

    const result = await service.processarFechamento(carga, {
      usuarioId: '6d2f1a0e-7b3c-4d5e-8f90-1a2b3c4d5e6f',
      role: 'LOGISTICA',
    });

    assert.deepStrictEqual(result.pedidosRemovidos, [1001]);
    assert.deepStrictEqual(
      fakeSapiens.getRowsForPedido(1001).map((row) => [row.CODCAR, row.POSCAR]),
      [[0, 0]],
    );
    assert.deepStrictEqual(
      fakeSapiens.getRowsForPedido(2002).map((row) => [row.CODCAR, row.POSCAR]),
      [[10, 1]],
    );
    const trilha = await log.listByCarga(carga.codCar);
    assert.deepStrictEqual(trilha.map(decisaoSemId), [
      {
        codCar: 10,
        numPed: 1001,
        ocorridoEm: agora,
        origem: 'WATCHDOG',
        usuarioId: '6d2f1a0e-7b3c-4d5e-8f90-1a2b3c4d5e6f',
        role: 'LOGISTICA',
        motivo: 'SAIU_NO_FECHAMENTO',
        sitpedAntes: 4,
        sitpedAgora: 4,
        pesoConfirmado: 80,
        pesoObservado: 100,
        posCarAntes: 2,
        posCarAgora: 0,
        codCarDestino: null,
      },
    ]);
  });

  it('grava uma linha SAIU_NO_FECHAMENTO por pedido desvinculado e nenhuma para sitped 1', async () => {
    const carga = buildCarga();
    const log = new InMemoryLogMovimentacaoCargaRepository();
    const fakeSapiens = new FakeSapiens({
      cargas: [carga],
      rows: [
        buildRow({ NUM_PED: '1001', SITPED: 4, POSCAR: 2, PESO: 100 }),
        buildRow({ NUM_PED: '3003', SITPED: 5, POSCAR: 3, PESO: 40 }),
        buildRow({ NUM_PED: '2002', SITPED: 1, POSCAR: 1, PESO: 50 }),
      ],
      historicos: [
        new HistoricoPesoPedido(1001, 80, carga.codCar, new Date('2026-08-20T08:00:00.000Z')),
        new HistoricoPesoPedido(3003, 40, carga.codCar, new Date('2026-08-20T08:00:00.000Z')),
      ],
    });
    const service = new PedidoStageWatchdogService({
      pedidosRepository: fakeSapiens,
      cargoRepository: fakeSapiens,
      logMovimentacaoRepository: log,
    });

    await service.processarFechamento(carga, {
      usuarioId: '6d2f1a0e-7b3c-4d5e-8f90-1a2b3c4d5e6f',
      role: 'ADMIN',
    });

    const trilha = await log.listByCarga(carga.codCar);
    assert.deepStrictEqual(
      trilha
        .map((linha) => [linha.numPed, linha.motivo, linha.posCarAgora, linha.usuarioId])
        .sort((left, right) => Number(left[0]) - Number(right[0])),
      [
        [1001, 'SAIU_NO_FECHAMENTO', 0, '6d2f1a0e-7b3c-4d5e-8f90-1a2b3c4d5e6f'],
        [3003, 'SAIU_NO_FECHAMENTO', 0, '6d2f1a0e-7b3c-4d5e-8f90-1a2b3c4d5e6f'],
      ],
    );
    assert.deepStrictEqual(await log.listByPedido(2002), []);
    assert.deepStrictEqual(
      fakeSapiens.getRowsForPedido(1001).map((row) => [row.CODCAR, row.POSCAR]),
      [[0, 0]],
    );
    assert.deepStrictEqual(
      fakeSapiens.getRowsForPedido(3003).map((row) => [row.CODCAR, row.POSCAR]),
      [[0, 0]],
    );
  });

  it('não grava SAIU_NO_FECHAMENTO quando a carga só tem pedido com sitped 1', async () => {
    const carga = buildCarga();
    const log = new InMemoryLogMovimentacaoCargaRepository();
    const fakeSapiens = new FakeSapiens({
      cargas: [carga],
      rows: [buildRow({ NUM_PED: '2002', SITPED: 1, POSCAR: 1, PESO: 50 })],
    });
    const service = new PedidoStageWatchdogService({
      pedidosRepository: fakeSapiens,
      cargoRepository: fakeSapiens,
      logMovimentacaoRepository: log,
    });

    const result = await service.processarFechamento(carga, {
      usuarioId: '6d2f1a0e-7b3c-4d5e-8f90-1a2b3c4d5e6f',
      role: 'LOGISTICA',
    });

    assert.deepStrictEqual(result.pedidosRemovidos, []);
    assert.deepStrictEqual(await log.listByCarga(carga.codCar), []);
    assert.deepStrictEqual(
      fakeSapiens.getRowsForPedido(2002).map((row) => [row.CODCAR, row.POSCAR]),
      [[10, 1]],
    );
  });

  it('não grava SAIU_NO_FECHAMENTO quando o pedido já está com codCar zero', async () => {
    const carga = buildCarga();
    const log = new InMemoryLogMovimentacaoCargaRepository();
    const service = new PedidoStageWatchdogService({
      pedidosRepository: buildStageOnlyPedidosRepository([
        { numPed: 1001, peso: 100, codCar: 0, posCar: 0, sitPed: 4 },
      ]),
      cargoRepository: { updatePedidoCarga: async () => {} },
      logMovimentacaoRepository: log,
    });

    await service.processarFechamento(carga, {
      usuarioId: '6d2f1a0e-7b3c-4d5e-8f90-1a2b3c4d5e6f',
      role: 'LOGISTICA',
    });

    assert.deepStrictEqual(await log.listByPedido(1001), []);
  });

  it('não grava SAIU_NO_FECHAMENTO quando o ERP recusa zerar o vínculo', async () => {
    const carga = buildCarga();
    const log = new InMemoryLogMovimentacaoCargaRepository();
    const service = new PedidoStageWatchdogService({
      pedidosRepository: buildStageOnlyPedidosRepository([
        { numPed: 1001, peso: 100, codCar: 10, posCar: 2, sitPed: 4 },
      ]),
      cargoRepository: {
        updatePedidoCarga: async () => {
          throw new Error('erp indisponível');
        },
      },
      logMovimentacaoRepository: log,
    });

    await assert.rejects(
      () => service.processarFechamento(carga, {
        usuarioId: '6d2f1a0e-7b3c-4d5e-8f90-1a2b3c4d5e6f',
        role: 'LOGISTICA',
      }),
      /erp indisponível/,
    );

    assert.deepStrictEqual(await log.listByPedido(1001), []);
  });

  it('grava a saída do fechamento sem usuário quando o fechamento não traz o papel', async () => {
    const carga = buildCarga();
    const log = new InMemoryLogMovimentacaoCargaRepository();
    const agora = new Date('2026-08-20T12:00:00.000Z');
    const service = new PedidoStageWatchdogService({
      pedidosRepository: buildStageOnlyPedidosRepository([
        { numPed: 1001, peso: 100, codCar: 10, posCar: 2, sitPed: 4 },
      ]),
      cargoRepository: { updatePedidoCarga: async () => {} },
      logMovimentacaoRepository: log,
      now: () => agora,
    });

    await service.processarFechamento(carga, {
      usuarioId: '6d2f1a0e-7b3c-4d5e-8f90-1a2b3c4d5e6f',
      role: null,
    });

    const trilha = await log.listByPedido(1001);
    assert.strictEqual(trilha.length, 1);
    assert.strictEqual(trilha[0]?.motivo, 'SAIU_NO_FECHAMENTO');
    assert.strictEqual(trilha[0]?.origem, 'WATCHDOG');
    assert.strictEqual(trilha[0]?.usuarioId, null);
    assert.strictEqual(trilha[0]?.role, null);
    assert.strictEqual(trilha[0]?.pesoConfirmado, null);
    assert.strictEqual(trilha[0]?.pesoObservado, 100);
    assert.strictEqual(trilha[0]?.sitpedAgora, 4);
    assert.strictEqual(trilha[0]?.posCarAgora, 0);
  });
});
