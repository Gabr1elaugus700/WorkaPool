import { Prisma, PrismaClient } from "@prisma/client";
import prismaInstance from "../../../config/prisma";
import type { NovoLancamentoSaldoIbc } from "../types/saldoIbc.types";

export interface IIbcSaldoRepository {
  gravar(tx: unknown, rows: readonly NovoLancamentoSaldoIbc[]): Promise<void>;
}

export class IbcSaldoRepository implements IIbcSaldoRepository {
  constructor(private readonly prisma: PrismaClient = prismaInstance) {}

  async gravar(tx: unknown, rows: readonly NovoLancamentoSaldoIbc[]): Promise<void> {
    if (rows.length === 0) return;
    await (tx as Prisma.TransactionClient).ibcSaldoLancamento.createMany({ data: [...rows] });
  }
}
