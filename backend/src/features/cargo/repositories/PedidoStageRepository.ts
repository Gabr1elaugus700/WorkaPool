import { Prisma, PrismaClient } from '@prisma/client';
import prismaInstance from '../../../config/prisma';
import {
  PedidoStageRecord,
  PedidoStageSaveInput,
} from '../entities/PedidoStageRecord';
import { IPedidoStageRepository } from './IPedidoStageRepository';

function parseConfirmedSnapshot(value: Prisma.JsonValue): number[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .filter((item): item is number => typeof item === 'number')
    .map((item) => Number(item));
}

type PedidoStagePersistenceRow = {
  id: string;
  numPed: number;
  cargaId: string;
  codCar: number;
  stageStartedAt: Date | null;
  openAccumulatedMs: number;
  observedPeso: Prisma.Decimal | number | string;
  savedPosCar: number;
  confirmedNumPedsSnapshot: Prisma.JsonValue;
  lastObservedSitPed: number;
  pausedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

function mapPedidoStage(row: PedidoStagePersistenceRow): PedidoStageRecord {
  return new PedidoStageRecord({
    id: row.id,
    numPed: row.numPed,
    cargaId: row.cargaId,
    codCar: row.codCar,
    stageStartedAt: row.stageStartedAt,
    openAccumulatedMs: row.openAccumulatedMs,
    observedPeso: Number(row.observedPeso),
    savedPosCar: row.savedPosCar,
    confirmedNumPedsSnapshot: parseConfirmedSnapshot(row.confirmedNumPedsSnapshot),
    lastObservedSitPed: row.lastObservedSitPed,
    pausedAt: row.pausedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

export class PedidoStageRepository implements IPedidoStageRepository {
  constructor(private readonly prisma: PrismaClient = prismaInstance) {}

  async findActiveByPedidoCarga(
    numPed: number,
    codCar: number,
  ): Promise<PedidoStageRecord | null> {
    const row = await this.prisma.pedidoStagePedido.findUnique({
      where: {
        numPed_codCar: {
          numPed,
          codCar,
        },
      },
    });

    return row ? mapPedidoStage(row) : null;
  }

  async save(input: PedidoStageSaveInput): Promise<PedidoStageRecord> {
    const row = await this.prisma.pedidoStagePedido.upsert({
      where: {
        numPed_codCar: {
          numPed: input.numPed,
          codCar: input.codCar,
        },
      },
      create: {
        numPed: input.numPed,
        cargaId: input.cargaId,
        codCar: input.codCar,
        stageStartedAt: input.stageStartedAt,
        openAccumulatedMs: input.openAccumulatedMs,
        observedPeso: input.observedPeso,
        savedPosCar: input.savedPosCar,
        confirmedNumPedsSnapshot: input.confirmedNumPedsSnapshot,
        lastObservedSitPed: input.lastObservedSitPed,
        pausedAt: input.pausedAt,
      },
      update: {
        cargaId: input.cargaId,
        stageStartedAt: input.stageStartedAt,
        openAccumulatedMs: input.openAccumulatedMs,
        observedPeso: input.observedPeso,
        savedPosCar: input.savedPosCar,
        confirmedNumPedsSnapshot: input.confirmedNumPedsSnapshot,
        lastObservedSitPed: input.lastObservedSitPed,
        pausedAt: input.pausedAt,
      },
    });

    return mapPedidoStage(row);
  }
}
