import { Prisma, PrismaClient } from "@prisma/client";
import prismaInstance from "../../../config/prisma";
import type { LancamentoSaldoIbc, NovoLancamentoSaldoIbc } from "../types/saldoIbc.types";

export interface IIbcSaldoRepository {
  listar(): Promise<LancamentoSaldoIbc[]>;
  gravar(tx: unknown, rows: readonly NovoLancamentoSaldoIbc[]): Promise<void>;
  aplicar(
    planejar: (existentes: readonly LancamentoSaldoIbc[]) => NovoLancamentoSaldoIbc,
  ): Promise<void>;
}

function mapRow(row: {
  id: string;
  tipo: LancamentoSaldoIbc["tipo"];
  quantidade: number;
  codRep: number | null;
  codCli: string | null;
  cliente: string | null;
  numPed: string | null;
  ibcId: string | null;
  identificador: string | null;
  expedicaoIbcId: string | null;
  codCar: number | null;
  motivo: string | null;
  actorId: string;
  createdAt: Date;
}): LancamentoSaldoIbc {
  return row;
}

export class IbcSaldoRepository implements IIbcSaldoRepository {
  constructor(private readonly prisma: PrismaClient = prismaInstance) {}

  async listar(): Promise<LancamentoSaldoIbc[]> {
    const rows = await this.prisma.ibcSaldoLancamento.findMany({ orderBy: { createdAt: "asc" } });
    return rows.map(mapRow);
  }

  async gravar(tx: unknown, rows: readonly NovoLancamentoSaldoIbc[]): Promise<void> {
    if (rows.length === 0) return;
    await (tx as Prisma.TransactionClient).ibcSaldoLancamento.createMany({ data: [...rows] });
  }

  async aplicar(
    planejar: (existentes: readonly LancamentoSaldoIbc[]) => NovoLancamentoSaldoIbc,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const rows = await tx.ibcSaldoLancamento.findMany({ orderBy: { createdAt: "asc" } });
      await tx.ibcSaldoLancamento.create({ data: planejar(rows.map(mapRow)) });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }
}
