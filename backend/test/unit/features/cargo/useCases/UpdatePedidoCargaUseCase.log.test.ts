import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Role } from '@prisma/client';
import {
  Carga,
  SituacaoCarga,
} from '../../../../../src/features/cargo/entities/Carga';
import { UpdatePedidoCargaUseCase } from '../../../../../src/features/cargo/useCases/UpdatePedidoCarga.use-case';
import { PedidoRaw } from '../../../../../src/features/pedidos/types/PedidoRaw';
import { FakeSapiens } from '../../../../helpers/FakeSapiens';
import {
  MemoryLogMovimentacaoCarga,
  semInstante,
} from '../../../../helpers/MemoryLogMovimentacaoCarga';

const USUARIO_ID = '6d2f1a0e-7b3c-4d5e-8f90-1a2b3c4d5e6f';

const buildRow = (overrides: Partial<PedidoRaw> = {}): PedidoRaw => ({
  NUM_PED: '3003',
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
  CODCAR: 0,
  POSCAR: 0,
  SITCAR: '',
  QTD_ORI_PED: 1,
  ...overrides,
});

function cargaAberta(codCar: number, id: string): Carga {
  return new Carga({
    id,
    codCar,
    destino: 'Blumenau',
    pesoMaximo: 1000,
    previsaoSaida: new Date('2026-08-20T10:00:00.000Z'),
    situacao: SituacaoCarga.ABERTA,
  });
}

describe('UpdatePedidoCargaUseCase log de alocação', () => {
  it('registra ALOCOU com o usuário que colocou o pedido solto na carga', async () => {
    const fakeSapiens = new FakeSapiens({
      cargas: [cargaAberta(11, 'carga-11')],
      rows: [
        buildRow({ DERIVACAO: '001', PESO: 100, CODCAR: 0, POSCAR: 0 }),
        buildRow({ DERIVACAO: '002', PESO: 50, CODCAR: 0, POSCAR: 0 }),
      ],
      situacoes: { 3003: 1 },
    });
    const log = new MemoryLogMovimentacaoCarga();
    const useCase = new UpdatePedidoCargaUseCase(fakeSapiens, fakeSapiens, log);

    await useCase.execute(3003, 11, 2, {
      usuarioId: USUARIO_ID,
      role: Role.VENDAS,
    });

    const trilha = await log.listByPedido(3003);

    assert.equal(trilha.length, 1);
    assert.ok(trilha[0]?.ocorridoEm instanceof Date);
    assert.deepEqual(semInstante(trilha[0]!), {
      codCar: 11,
      numPed: 3003,
      origem: 'USUARIO',
      usuarioId: USUARIO_ID,
      role: Role.VENDAS,
      motivo: 'ALOCOU',
      sitpedAntes: 1,
      sitpedAgora: 1,
      pesoConfirmado: 150,
      pesoObservado: null,
      posCarAntes: 0,
      posCarAgora: 2,
      codCarDestino: null,
    });
    assert.equal(fakeSapiens.getWriteCounts().historicosCriados, 1);
    assert.equal(fakeSapiens.getWriteCounts().pedidosCargaAtualizados, 1);
  });

  it('registra TIROU com o usuário que devolveu o pedido para a lista', async () => {
    const fakeSapiens = new FakeSapiens({
      cargas: [cargaAberta(13, 'carga-13')],
      rows: [
        buildRow({ DERIVACAO: '001', PESO: 80, CODCAR: 13, POSCAR: 1 }),
        buildRow({ DERIVACAO: '002', PESO: 70, CODCAR: 13, POSCAR: 1 }),
      ],
      situacoes: { 3003: 1 },
    });
    const log = new MemoryLogMovimentacaoCarga();
    const useCase = new UpdatePedidoCargaUseCase(fakeSapiens, fakeSapiens, log);

    await useCase.execute(3003, 0, 0, {
      usuarioId: USUARIO_ID,
      role: Role.LOGISTICA,
    });

    const trilha = await log.listByCarga(13);
    const pedidosNaCarga = await fakeSapiens.getPedidosByCarga(13);

    assert.equal(trilha.length, 1);
    assert.deepEqual(semInstante(trilha[0]!), {
      codCar: 13,
      numPed: 3003,
      origem: 'USUARIO',
      usuarioId: USUARIO_ID,
      role: Role.LOGISTICA,
      motivo: 'TIROU',
      sitpedAntes: 1,
      sitpedAgora: 1,
      pesoConfirmado: 150,
      pesoObservado: null,
      posCarAntes: 1,
      posCarAgora: 0,
      codCarDestino: null,
    });
    assert.equal(
      pedidosNaCarga.some((pedido) => pedido.numPed === '3003'),
      false,
    );
    assert.equal(fakeSapiens.getWriteCounts().historicosCriados, 0);
  });

  it('registra MUDOU_DE_CARGA na carga de origem com o destino', async () => {
    const fakeSapiens = new FakeSapiens({
      cargas: [cargaAberta(13, 'carga-13'), cargaAberta(11, 'carga-11')],
      rows: [
        buildRow({ DERIVACAO: '001', PESO: 100, CODCAR: 13, POSCAR: 2 }),
        buildRow({ DERIVACAO: '002', PESO: 50, CODCAR: 13, POSCAR: 2 }),
      ],
      situacoes: { 3003: 1 },
    });
    const log = new MemoryLogMovimentacaoCarga();
    const useCase = new UpdatePedidoCargaUseCase(fakeSapiens, fakeSapiens, log);

    await useCase.execute(3003, 11, 4, {
      usuarioId: USUARIO_ID,
      role: Role.ADMIN,
    });

    const origem = await log.listByCarga(13);
    const destino = await log.listByCarga(11);

    assert.equal(origem.length, 1);
    assert.deepEqual(semInstante(origem[0]!), {
      codCar: 13,
      numPed: 3003,
      origem: 'USUARIO',
      usuarioId: USUARIO_ID,
      role: Role.ADMIN,
      motivo: 'MUDOU_DE_CARGA',
      sitpedAntes: 1,
      sitpedAgora: 1,
      pesoConfirmado: 150,
      pesoObservado: null,
      posCarAntes: 2,
      posCarAgora: 4,
      codCarDestino: 11,
    });
    assert.deepEqual(destino, []);
    assert.equal(fakeSapiens.getWriteCounts().historicosCriados, 1);
    assert.equal(fakeSapiens.getWriteCounts().pedidosCargaAtualizados, 1);
  });

  it('não registra log quando a falha é no ERP', async () => {
    const fakeSapiens = new FakeSapiens({
      cargas: [cargaAberta(11, 'carga-11')],
      rows: [buildRow({ PESO: 150, CODCAR: 0, POSCAR: 0 })],
      situacoes: { 3003: 1 },
    });
    const erpIndisponivel = Object.assign(fakeSapiens, {
      updatePedidoCarga: async () => {
        throw new Error('erp indisponivel');
      },
    });
    const log = new MemoryLogMovimentacaoCarga();
    const useCase = new UpdatePedidoCargaUseCase(
      erpIndisponivel,
      erpIndisponivel,
      log,
    );

    await assert.rejects(
      () =>
        useCase.execute(3003, 11, 2, {
          usuarioId: USUARIO_ID,
          role: Role.VENDAS,
        }),
      /erp indisponivel/,
    );

    assert.deepEqual(await log.listByPedido(3003), []);
    assert.equal(fakeSapiens.getWriteCounts().pedidosCargaAtualizados, 0);
    assert.equal(fakeSapiens.getRowsForPedido(3003)[0]?.CODCAR, 0);
  });

  it('não registra log ao reposicionar o pedido na mesma carga', async () => {
    const fakeSapiens = new FakeSapiens({
      cargas: [cargaAberta(11, 'carga-11')],
      rows: [buildRow({ PESO: 150, CODCAR: 11, POSCAR: 1 })],
      situacoes: { 3003: 1 },
    });
    const log = new MemoryLogMovimentacaoCarga();
    const useCase = new UpdatePedidoCargaUseCase(fakeSapiens, fakeSapiens, log);

    await useCase.execute(3003, 11, 3, {
      usuarioId: USUARIO_ID,
      role: Role.LOGISTICA,
    });

    assert.deepEqual(await log.listByPedido(3003), []);
    assert.equal(fakeSapiens.getRowsForPedido(3003)[0]?.POSCAR, 3);
    assert.equal(fakeSapiens.getWriteCounts().historicosCriados, 1);
  });
});
