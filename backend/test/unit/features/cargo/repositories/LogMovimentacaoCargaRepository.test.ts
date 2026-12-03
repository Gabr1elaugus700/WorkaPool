import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { MotivoLogMovimentacaoCarga, PrismaClient, Role } from '@prisma/client';
import {
  AppendLogMovimentacaoCargaInput,
  LogMovimentacaoCargaRepository,
} from '../../../../../src/features/cargo/repositories/LogMovimentacaoCargaRepository';

type StoredMovimento = {
  id: string;
  codCar: number;
  numPed: number;
  ocorridoEm: Date;
  origem: 'USUARIO' | 'WATCHDOG';
  usuarioId: string | null;
  role: Role | null;
  motivo: AppendLogMovimentacaoCargaInput['motivo'];
  sitpedAntes: number | null;
  sitpedAgora: number | null;
  pesoConfirmado: number | null;
  pesoObservado: number | null;
  posCarAntes: number | null;
  posCarAgora: number | null;
  codCarDestino: number | null;
};

type Where = { numPed: number } | { codCar: number };

type OrderClause = { ocorridoEm: 'asc' | 'desc' };

function matches(row: StoredMovimento, where: Where): boolean {
  if ('numPed' in where) {
    return row.numPed === where.numPed;
  }
  return row.codCar === where.codCar;
}

function compare(left: StoredMovimento, right: StoredMovimento, orderBy: OrderClause[]): number {
  for (const clause of orderBy) {
    const delta = left.ocorridoEm.getTime() - right.ocorridoEm.getTime();
    if (delta !== 0) {
      return clause.ocorridoEm === 'desc' ? -delta : delta;
    }
  }
  return 0;
}

function createMemoryPrisma(): PrismaClient {
  const rows: StoredMovimento[] = [];
  let sequence = 0;
  const db = {
    logMovimentacaoCarga: {
      async create(args: { data: Omit<StoredMovimento, 'id'> }): Promise<StoredMovimento> {
        sequence += 1;
        const stored: StoredMovimento = {
          ...args.data,
          id: `mov-${sequence}`,
        };
        rows.push(stored);
        return { ...stored };
      },
      async findMany(args: { where: Where; orderBy: OrderClause[] }): Promise<StoredMovimento[]> {
        return rows
          .filter((row) => matches(row, args.where))
          .sort((left, right) => compare(left, right, args.orderBy))
          .map((row) => ({ ...row }));
      },
    },
  };
  return db as unknown as PrismaClient;
}

function pedidoNaCarga(): {
  codCar: number;
  numPed: number;
  ocorridoEm: Date;
  codCarDestino: null;
} {
  return {
    codCar: 321,
    numPed: 4401,
    ocorridoEm: new Date('2026-12-03T15:04:00.000Z'),
    codCarDestino: null,
  };
}

function decisaoUsuario(
  overrides: Partial<Extract<AppendLogMovimentacaoCargaInput, { origem: 'USUARIO' }>> = {},
): AppendLogMovimentacaoCargaInput {
  return {
    ...pedidoNaCarga(),
    origem: 'USUARIO',
    usuarioId: '6d2f1a0e-7b3c-4d5e-8f90-1a2b3c4d5e6f',
    role: 'LOGISTICA',
    motivo: 'ALOCOU',
    sitpedAntes: 2,
    sitpedAgora: 1,
    pesoConfirmado: 180.5,
    pesoObservado: 180.125,
    posCarAntes: null,
    posCarAgora: 3,
    ...overrides,
  };
}

function decisaoWatchdog(
  overrides: Partial<Extract<AppendLogMovimentacaoCargaInput, { usuarioId: null }>> = {},
): AppendLogMovimentacaoCargaInput {
  return {
    ...pedidoNaCarga(),
    origem: 'WATCHDOG',
    usuarioId: null,
    role: null,
    motivo: 'SAIU_POR_TEMPO',
    sitpedAntes: 1,
    sitpedAgora: 4,
    pesoConfirmado: 180.5,
    pesoObservado: 190,
    posCarAntes: 3,
    posCarAgora: 0,
    ...overrides,
  };
}

describe('log de movimentação da carga', () => {
  it('devolve a decisão gravada quando a trilha é lida pelo pedido', async () => {
    const repository = new LogMovimentacaoCargaRepository(createMemoryPrisma());
    const gravada = await repository.append(decisaoUsuario());
    await repository.append(
      decisaoUsuario({
        numPed: 4402,
        motivo: 'TIROU',
        ocorridoEm: new Date('2026-12-03T16:00:00.000Z'),
      }),
    );

    const trilha = await repository.listByPedido(4401);

    assert.deepEqual(trilha, [
      {
        id: gravada.id,
        codCar: 321,
        numPed: 4401,
        ocorridoEm: new Date('2026-12-03T15:04:00.000Z'),
        origem: 'USUARIO',
        usuarioId: '6d2f1a0e-7b3c-4d5e-8f90-1a2b3c4d5e6f',
        role: 'LOGISTICA',
        motivo: 'ALOCOU',
        sitpedAntes: 2,
        sitpedAgora: 1,
        pesoConfirmado: 180.5,
        pesoObservado: 180.125,
        posCarAntes: null,
        posCarAgora: 3,
        codCarDestino: null,
      },
    ]);
  });

  it('lista o pedido da decisão mais recente para a mais antiga', async () => {
    const repository = new LogMovimentacaoCargaRepository(createMemoryPrisma());
    await repository.append(
      decisaoUsuario({
        motivo: 'ALOCOU',
        ocorridoEm: new Date('2026-12-03T15:00:00.000Z'),
      }),
    );
    await repository.append(
      decisaoUsuario({
        motivo: 'TIROU',
        ocorridoEm: new Date('2026-12-03T17:00:00.000Z'),
        posCarAgora: 0,
      }),
    );
    await repository.append(
      decisaoUsuario({
        motivo: 'ENTROU_EM_STAGE',
        origem: 'USUARIO',
        ocorridoEm: new Date('2026-12-03T16:00:00.000Z'),
      }),
    );

    const trilha = await repository.listByPedido(4401);

    assert.deepEqual(
      trilha.map((linha) => linha.motivo),
      ['TIROU', 'ENTROU_EM_STAGE', 'ALOCOU'],
    );
  });

  it('lista a carga da decisão mais recente para a mais antiga', async () => {
    const repository = new LogMovimentacaoCargaRepository(createMemoryPrisma());
    await repository.append(
      decisaoUsuario({
        codCar: 321,
        numPed: 4401,
        motivo: 'ALOCOU',
        ocorridoEm: new Date('2026-12-03T15:00:00.000Z'),
      }),
    );
    await repository.append(
      decisaoUsuario({
        codCar: 999,
        numPed: 4402,
        motivo: 'ALOCOU',
        ocorridoEm: new Date('2026-12-03T18:00:00.000Z'),
      }),
    );
    await repository.append(
      decisaoUsuario({
        codCar: 321,
        numPed: 4401,
        motivo: 'TIROU',
        ocorridoEm: new Date('2026-12-03T16:00:00.000Z'),
        posCarAgora: 0,
      }),
    );

    const trilha = await repository.listByCarga(321);

    assert.deepEqual(
      trilha.map((linha) => [linha.numPed, linha.motivo]),
      [
        [4401, 'TIROU'],
        [4401, 'ALOCOU'],
      ],
    );
  });

  it('guarda a carga de destino na linha da carga de origem', async () => {
    const repository = new LogMovimentacaoCargaRepository(createMemoryPrisma());
    await repository.append(
      decisaoUsuario({
        codCar: 321,
        codCarDestino: 654,
        motivo: 'MUDOU_DE_CARGA',
        ocorridoEm: new Date('2026-12-03T15:30:00.000Z'),
        posCarAntes: 2,
        posCarAgora: 4,
      }),
    );
    await repository.append(
      decisaoUsuario({
        codCar: 654,
        numPed: 4402,
        motivo: 'ALOCOU',
        ocorridoEm: new Date('2026-12-03T15:00:00.000Z'),
      }),
    );

    const origem = await repository.listByCarga(321);
    const destino = await repository.listByCarga(654);

    assert.deepEqual(
      origem.map((linha) => [linha.numPed, linha.motivo, linha.codCarDestino]),
      [[4401, 'MUDOU_DE_CARGA', 654]],
    );
    assert.deepEqual(
      destino.map((linha) => [linha.numPed, linha.motivo, linha.codCarDestino]),
      [[4402, 'ALOCOU', null]],
    );
  });

  it('grava a decisão do watchdog sem usuário', async () => {
    const repository = new LogMovimentacaoCargaRepository(createMemoryPrisma());
    await repository.append(decisaoWatchdog());

    const [linha] = await repository.listByPedido(4401);

    assert.equal(linha.origem, 'WATCHDOG');
    assert.equal(linha.usuarioId, null);
    assert.equal(linha.role, null);
    assert.equal(linha.motivo, 'SAIU_POR_TEMPO');
    assert.equal(linha.sitpedAntes, 1);
    assert.equal(linha.sitpedAgora, 4);
    assert.equal(linha.pesoConfirmado, 180.5);
    assert.equal(linha.pesoObservado, 190);
    assert.equal(linha.posCarAntes, 3);
    assert.equal(linha.posCarAgora, 0);
  });

  it('grava quem fechou a carga sem mudar a origem do watchdog', async () => {
    const repository = new LogMovimentacaoCargaRepository(createMemoryPrisma());
    await repository.append({
      codCar: 321,
      numPed: 4401,
      ocorridoEm: new Date('2026-12-03T18:10:00.000Z'),
      origem: 'WATCHDOG',
      usuarioId: '6d2f1a0e-7b3c-4d5e-8f90-1a2b3c4d5e6f',
      role: 'LOGISTICA',
      motivo: 'SAIU_NO_FECHAMENTO',
      sitpedAntes: 4,
      sitpedAgora: 4,
      pesoConfirmado: 180.5,
      pesoObservado: 180.5,
      posCarAntes: 3,
      posCarAgora: 0,
      codCarDestino: null,
    });

    const [linha] = await repository.listByPedido(4401);

    assert.equal(linha.origem, 'WATCHDOG');
    assert.equal(linha.usuarioId, '6d2f1a0e-7b3c-4d5e-8f90-1a2b3c4d5e6f');
    assert.equal(linha.role, 'LOGISTICA');
    assert.equal(linha.motivo, 'SAIU_NO_FECHAMENTO');
    assert.equal(linha.posCarAgora, 0);
  });

  it('preserva peso e posição zero e aceita snapshot sem peso', async () => {
    const repository = new LogMovimentacaoCargaRepository(createMemoryPrisma());
    await repository.append(
      decisaoUsuario({
        numPed: 4401,
        motivo: 'TIROU',
        pesoConfirmado: 0,
        pesoObservado: 0,
        posCarAntes: 0,
        posCarAgora: 0,
      }),
    );
    await repository.append(
      decisaoWatchdog({
        numPed: 4402,
        pesoConfirmado: null,
        pesoObservado: null,
        sitpedAntes: null,
        sitpedAgora: null,
        posCarAntes: null,
        posCarAgora: null,
      }),
    );

    const [tirou] = await repository.listByPedido(4401);
    const [semPeso] = await repository.listByPedido(4402);

    assert.equal(tirou.pesoConfirmado, 0);
    assert.equal(tirou.pesoObservado, 0);
    assert.equal(tirou.posCarAntes, 0);
    assert.equal(tirou.posCarAgora, 0);
    assert.equal(semPeso.pesoConfirmado, null);
    assert.equal(semPeso.pesoObservado, null);
    assert.equal(semPeso.sitpedAntes, null);
    assert.equal(semPeso.sitpedAgora, null);
  });

  it('acrescenta outra linha quando a mesma decisão se repete', async () => {
    const repository = new LogMovimentacaoCargaRepository(createMemoryPrisma());
    const decisao = decisaoUsuario();
    await repository.append(decisao);
    await repository.append({
      ...decisao,
      ocorridoEm: new Date('2026-12-03T15:05:00.000Z'),
    });

    const trilha = await repository.listByPedido(4401);

    assert.equal(trilha.length, 2);
    assert.deepEqual(
      trilha.map((linha) => linha.motivo),
      ['ALOCOU', 'ALOCOU'],
    );
  });

  it('devolve lista vazia para carga e pedido sem movimento', async () => {
    const repository = new LogMovimentacaoCargaRepository(createMemoryPrisma());

    assert.deepEqual(await repository.listByCarga(321), []);
    assert.deepEqual(await repository.listByPedido(4401), []);
  });

  it('preserva o texto exato de cada motivo da trilha', async () => {
    const motivos = [
      'ALOCOU',
      'TIROU',
      'MUDOU_DE_CARGA',
      'ENTROU_EM_STAGE',
      'PAUSOU_STAGE',
      'RESETOU_RELÓGIO',
      'SAIU_POR_TEMPO',
      'SAIU_POR_PESO_ABERTO',
      'VOLTOU_POSICAO',
      'FOI_PARA_O_FIM',
      'SAIU_POR_CAPACIDADE',
      'PESO_CONFIRMADO_CAIU',
      'SAIU_NO_FECHAMENTO',
    ] as const;
    assert.deepEqual(
      [...motivos].sort(),
      Object.values(MotivoLogMovimentacaoCarga).sort(),
    );

    const repository = new LogMovimentacaoCargaRepository(createMemoryPrisma());
    for (const [index, motivo] of motivos.entries()) {
      await repository.append(
        decisaoUsuario({
          numPed: 5000 + index,
          motivo,
          ocorridoEm: new Date(Date.UTC(2026, 11, 3, 15, index, 0)),
        }),
      );
    }

    const relogio = await repository.listByPedido(5005);

    assert.equal(relogio[0]?.motivo, 'RESETOU_RELÓGIO');
  });
});
