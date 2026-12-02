import { Prisma, PrismaClient } from '@prisma/client';
import prismaInstance from '../../../config/prisma';

export type PedidoStageSaveInput = {
  numPed: number;
  cargaId: string;
  codCar: number;
  stageStartedAt: Date | null;
  openAccumulatedMs: number;
  observedPeso: number;
  savedPosCar: number;
  confirmedNumPedsSnapshot: number[];
  lastObservedSitPed: number;
  pausedAt: Date | null;
};

export type PedidoStageRecord = PedidoStageSaveInput & {
  id: string;
  createdAt: Date;
  updatedAt: Date;
};

export interface IPedidoStageRepository {
  findActiveByPedidoCarga(numPed: number, codCar: number): Promise<PedidoStageRecord | null>;
  save(input: PedidoStageSaveInput): Promise<PedidoStageRecord>;
}

type Row = {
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

function mapRow(row: Row): PedidoStageRecord {
  const createdAt = row.createdAt;
  const snapshot = Array.isArray(row.confirmedNumPedsSnapshot)
    ? row.confirmedNumPedsSnapshot.filter((item): item is number => typeof item === 'number')
    : [];
  return {
    id: row.id,
    numPed: row.numPed,
    cargaId: row.cargaId,
    codCar: row.codCar,
    stageStartedAt: row.stageStartedAt,
    openAccumulatedMs: row.openAccumulatedMs,
    observedPeso: Number(row.observedPeso),
    savedPosCar: row.savedPosCar,
    confirmedNumPedsSnapshot: snapshot,
    lastObservedSitPed: row.lastObservedSitPed,
    pausedAt: row.pausedAt,
    createdAt,
    updatedAt: row.updatedAt,
  };
}

export class PedidoStageRepository implements IPedidoStageRepository {
  constructor(private readonly prisma: PrismaClient = prismaInstance) {}

  async findActiveByPedidoCarga(numPed: number, codCar: number): Promise<PedidoStageRecord | null> {
    const row = await this.prisma.pedidoStagePedido.findUnique({
      where: { numPed_codCar: { numPed, codCar } },
    });
    return row ? mapRow(row) : null;
  }

  async save(input: PedidoStageSaveInput): Promise<PedidoStageRecord> {
    const data = {
      cargaId: input.cargaId,
      stageStartedAt: input.stageStartedAt,
      openAccumulatedMs: input.openAccumulatedMs,
      observedPeso: input.observedPeso,
      savedPosCar: input.savedPosCar,
      confirmedNumPedsSnapshot: input.confirmedNumPedsSnapshot,
      lastObservedSitPed: input.lastObservedSitPed,
      pausedAt: input.pausedAt,
    };
    return mapRow(
      await this.prisma.pedidoStagePedido.upsert({
        where: { numPed_codCar: { numPed: input.numPed, codCar: input.codCar } },
        create: { numPed: input.numPed, codCar: input.codCar, ...data },
        update: data,
      }),
    );
  }
}
