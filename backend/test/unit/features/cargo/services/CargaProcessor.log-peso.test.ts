import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  Carga,
  SituacaoCarga,
} from '../../../../../src/features/cargo/entities/Carga';
import { ILogMovimentacaoCargaRepository } from '../../../../../src/features/cargo/repositories/LogMovimentacaoCargaRepository';
import { CargaProcessor } from '../../../../../src/features/cargo/services/CargaProcessor';
import { PesoCargaCalculator } from '../../../../../src/features/cargo/services/PesoCargaCalculator';
import { HistoricoPesoPedido } from '../../../../../src/features/pedidos/entities/HistoricoPesoPedido';
import { PedidoService } from '../../../../../src/features/pedidos/services/PedidoService';
import { PedidoRaw } from '../../../../../src/features/pedidos/types/PedidoRaw';
import { FakeSapiens } from '../../../../helpers/FakeSapiens';
import {
  MemoryLogMovimentacaoCarga,
  semInstante,
} from '../../../../helpers/MemoryLogMovimentacaoCarga';

const buildRow = (overrides: Partial<PedidoRaw> = {}): PedidoRaw => ({
  NUM_PED: '1001',
  COD_CLI: 'C1',
  CLIENTE: 'Cliente Teste',
  CIDADE: 'Blumenau',
  ESTADO: 'SC',
  VENDEDOR: 'Vendedor Teste',
  CODREP: 1,
  BLOQUEADO: 'N',
  PESO: 300,
  PRODUTOS: 'Produto',
  DERIVACAO: '001',
  QUANTIDADE: 1,
  CODCAR: 10,
  POSCAR: 2,
  SITCAR: 'A',
  QTD_ORI_PED: 1,
  ...overrides,
});

function cargaAberta(pesoMaximo = 1000): Carga {
  return new Carga({
    id: 'carga-1',
    codCar: 10,
    destino: 'Blumenau',
    pesoMaximo,
    previsaoSaida: new Date('2026-08-20T10:00:00.000Z'),
    situacao: SituacaoCarga.ABERTA,
  });
}

function processorDe(
  fakeSapiens: FakeSapiens,
  log: ILogMovimentacaoCargaRepository,
): CargaProcessor {
  const pedidoService = new PedidoService(fakeSapiens);
  return new CargaProcessor(
    fakeSapiens,
    new PesoCargaCalculator(fakeSapiens, pedidoService),
    pedidoService,
    log,
  );
}

describe('CargaProcessor log do peso confirmado', () => {
  it('registra PESO_CONFIRMADO_CAIU sem mudar a posição', async () => {
    const carga = cargaAberta();
    const fakeSapiens = new FakeSapiens({
      cargas: [carga],
      rows: [buildRow({ PESO: 300, POSCAR: 2 })],
      historicos: [
        new HistoricoPesoPedido(
          1001,
          500,
          carga.codCar,
          new Date('2026-08-14T10:00:00.000Z'),
        ),
      ],
    });
    const log = new MemoryLogMovimentacaoCarga();
    const processor = processorDe(fakeSapiens, log);

    const resultado = await processor.processarMudancasPesoPedidos(carga);
    const [linha] = await log.listByPedido(1001);
    const pedido = (await fakeSapiens.getPedidosByCarga(10)).find(
      (item) => item.numPed === '1001',
    );

    assert.ok(linha);
    assert.ok(linha.ocorridoEm instanceof Date);
    assert.deepEqual(semInstante(linha), {
      codCar: 10,
      numPed: 1001,
      origem: 'WATCHDOG',
      usuarioId: null,
      role: null,
      motivo: 'PESO_CONFIRMADO_CAIU',
      sitpedAntes: 1,
      sitpedAgora: 1,
      pesoConfirmado: 500,
      pesoObservado: 300,
      posCarAntes: 2,
      posCarAgora: 2,
      codCarDestino: null,
    });
    assert.equal(pedido?.poscar, 2);
    assert.equal(fakeSapiens.getWriteCounts().pedidosCargaAtualizados, 0);
    assert.equal(fakeSapiens.getWriteCounts().historicosCriados, 1);
    const historicos = fakeSapiens
      .getHistoricos()
      .filter((item) => item.numPed === 1001);
    assert.equal(historicos[historicos.length - 1]?.peso, 300);
    assert.deepEqual(resultado.pedidosRemovidos, []);
    assert.deepEqual(resultado.pedidosReposicionados, []);
  });

  it('registra FOI_PARA_O_FIM quando o peso sobe e o pedido vai para a última posição', async () => {
    const carga = cargaAberta();
    const fakeSapiens = new FakeSapiens({
      cargas: [carga],
      rows: [
        buildRow({ NUM_PED: '1001', PESO: 500, POSCAR: 1 }),
        buildRow({ NUM_PED: '2002', PESO: 200, POSCAR: 2 }),
      ],
      historicos: [
        new HistoricoPesoPedido(
          1001,
          400,
          carga.codCar,
          new Date('2026-08-14T10:00:00.000Z'),
        ),
        new HistoricoPesoPedido(
          2002,
          200,
          carga.codCar,
          new Date('2026-08-14T10:00:00.000Z'),
        ),
      ],
    });
    const log = new MemoryLogMovimentacaoCarga();
    const processor = processorDe(fakeSapiens, log);

    const resultado = await processor.processarMudancasPesoPedidos(carga);
    const trilha = await log.listByCarga(10);
    const pedido = (await fakeSapiens.getPedidosByCarga(10)).find(
      (item) => item.numPed === '1001',
    );

    assert.equal(trilha.length, 1);
    assert.deepEqual(semInstante(trilha[0]!), {
      codCar: 10,
      numPed: 1001,
      origem: 'WATCHDOG',
      usuarioId: null,
      role: null,
      motivo: 'FOI_PARA_O_FIM',
      sitpedAntes: 1,
      sitpedAgora: 1,
      pesoConfirmado: 400,
      pesoObservado: 500,
      posCarAntes: 1,
      posCarAgora: 3,
      codCarDestino: null,
    });
    assert.equal(pedido?.poscar, 3);
    assert.deepEqual(resultado.pedidosReposicionados, [1001]);
    assert.equal(fakeSapiens.getWriteCounts().historicosCriados, 1);
  });

  it('registra SAIU_POR_CAPACIDADE quando o peso sobe e o pedido não cabe', async () => {
    const carga = cargaAberta(300);
    const fakeSapiens = new FakeSapiens({
      cargas: [carga],
      rows: [buildRow({ PESO: 400, POSCAR: 1 })],
      historicos: [
        new HistoricoPesoPedido(
          1001,
          200,
          carga.codCar,
          new Date('2026-08-14T10:00:00.000Z'),
        ),
      ],
    });
    const log = new MemoryLogMovimentacaoCarga();
    const processor = processorDe(fakeSapiens, log);

    const resultado = await processor.processarMudancasPesoPedidos(carga);
    const [linha] = await log.listByPedido(1001);

    assert.ok(linha);
    assert.deepEqual(semInstante(linha), {
      codCar: 10,
      numPed: 1001,
      origem: 'WATCHDOG',
      usuarioId: null,
      role: null,
      motivo: 'SAIU_POR_CAPACIDADE',
      sitpedAntes: 1,
      sitpedAgora: 1,
      pesoConfirmado: 200,
      pesoObservado: 400,
      posCarAntes: 1,
      posCarAgora: 0,
      codCarDestino: null,
    });
    assert.equal((await fakeSapiens.getPedidosByCarga(10)).length, 0);
    assert.equal(fakeSapiens.getRowsForPedido(1001)[0]?.CODCAR, 0);
    assert.equal(fakeSapiens.getRowsForPedido(1001)[0]?.POSCAR, 0);
    assert.deepEqual(resultado.pedidosRemovidos, [1001]);
    assert.equal(fakeSapiens.getWriteCounts().historicosCriados, 1);
  });

  it('não registra log no primeiro histórico automático sem mudança de vínculo', async () => {
    const carga = cargaAberta();
    const fakeSapiens = new FakeSapiens({
      cargas: [carga],
      rows: [buildRow({ PESO: 300, POSCAR: 2 })],
    });
    const log = new MemoryLogMovimentacaoCarga();

    const resultado = await processorDe(fakeSapiens, log).processarMudancasPesoPedidos(
      carga,
    );

    assert.deepEqual(await log.listByPedido(1001), []);
    assert.deepEqual(resultado.pedidosSemHistorico, [1001]);
    assert.equal(fakeSapiens.getWriteCounts().historicosCriados, 1);
    assert.equal(fakeSapiens.getWriteCounts().pedidosCargaAtualizados, 0);
    assert.equal(fakeSapiens.getRowsForPedido(1001)[0]?.POSCAR, 2);
  });

  it('não registra log quando o peso confirmado é igual ao último salvo', async () => {
    const carga = cargaAberta();
    const fakeSapiens = new FakeSapiens({
      cargas: [carga],
      rows: [buildRow({ PESO: 300, POSCAR: 2 })],
      historicos: [
        new HistoricoPesoPedido(
          1001,
          300,
          carga.codCar,
          new Date('2026-08-14T10:00:00.000Z'),
        ),
      ],
    });
    const log = new MemoryLogMovimentacaoCarga();

    await processorDe(fakeSapiens, log).processarMudancasPesoPedidos(carga);

    assert.deepEqual(await log.listByPedido(1001), []);
    assert.equal(fakeSapiens.getWriteCounts().historicosCriados, 0);
    assert.equal(fakeSapiens.getWriteCounts().pedidosCargaAtualizados, 0);
  });

  it('não registra SAIU_POR_CAPACIDADE quando o ERP falha ao tirar o pedido', async () => {
    const carga = cargaAberta(300);
    const fakeSapiens = new FakeSapiens({
      cargas: [carga],
      rows: [buildRow({ PESO: 400, POSCAR: 1 })],
      historicos: [
        new HistoricoPesoPedido(
          1001,
          200,
          carga.codCar,
          new Date('2026-08-14T10:00:00.000Z'),
        ),
      ],
    });
    fakeSapiens.updatePedidoCarga = async () => {
      throw new Error('erp indisponivel');
    };
    const log = new MemoryLogMovimentacaoCarga();

    const resultado = await processorDe(fakeSapiens, log).processarMudancasPesoPedidos(
      carga,
    );

    assert.deepEqual(await log.listByPedido(1001), []);
    assert.deepEqual(resultado.pedidosRemovidos, []);
    assert.equal(fakeSapiens.getRowsForPedido(1001)[0]?.CODCAR, 10);
    assert.equal(fakeSapiens.getWriteCounts().historicosCriados, 0);
  });
});
