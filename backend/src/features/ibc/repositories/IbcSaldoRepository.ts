import { Prisma, PrismaClient } from "@prisma/client";
import prismaInstance from "../../../config/prisma";
import { AppError } from "../../../utils/AppError";
import type { LancamentoSaldoIbc, NovoLancamentoSaldoIbc } from "../types/saldoIbc.types";

export interface IIbcSaldoRepository {
  listar(): Promise<LancamentoSaldoIbc[]>;
  gravar(tx: unknown, rows: readonly NovoLancamentoSaldoIbc[]): Promise<void>;
  inserir(row: NovoLancamentoSaldoIbc): Promise<void>;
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

function codigoPrisma(error: unknown): string | null {
  if (typeof error !== "object" || error === null || !("code" in error)) return null;
  return typeof error.code === "string" ? error.code : null;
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

  async inserir(row: NovoLancamentoSaldoIbc): Promise<void> {
    try {
      await this.prisma.ibcSaldoLancamento.create({ data: row });
    } catch (error: unknown) {
      if (codigoPrisma(error) === "P2002") {
        throw new AppError({
          message: "Este IBC já tem crédito de retorno",
          statusCode: 409,
          code: "IBC_SALDO_CREDITO_DUPLICADO",
        });
      }
      throw error;
    }
  }
}
