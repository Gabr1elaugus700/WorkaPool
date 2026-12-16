import { Prisma, PrismaClient } from "@prisma/client";
import { MotivoPerda } from "../entities/MotivoPerda";
import { IMotivoPerdaRepository } from "./IMotivoPerdaRepository";
import { AppError } from "../../../utils/AppError";

function toDomain(row: {
  id: string;
  nome: string;
  ativo: boolean;
  ordem: number;
  createdAt: Date;
  updatedAt: Date;
}): MotivoPerda {
  return new MotivoPerda({
    id: row.id,
    nome: row.nome,
    ativo: row.ativo,
    ordem: row.ordem,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

export class MotivoPerdaRepository implements IMotivoPerdaRepository {
  constructor(private prisma: PrismaClient = new PrismaClient()) {}

  async list(somenteAtivos: boolean): Promise<MotivoPerda[]> {
    const rows = await this.prisma.motivoPerda.findMany({
      where: somenteAtivos ? { ativo: true } : undefined,
      orderBy: [{ ordem: "asc" }, { nome: "asc" }],
    });
    return rows.map(toDomain);
  }

  async findById(id: string): Promise<MotivoPerda | null> {
    const row = await this.prisma.motivoPerda.findUnique({ where: { id } });
    return row ? toDomain(row) : null;
  }

  async findByNome(nome: string): Promise<MotivoPerda | null> {
    const row = await this.prisma.motivoPerda.findFirst({
      where: { nome: { equals: nome, mode: "insensitive" } },
    });
    return row ? toDomain(row) : null;
  }

  async countJustificativas(id: string): Promise<number> {
    return this.prisma.lossReason.count({ where: { motivoId: id } });
  }

  async nextOrdem(): Promise<number> {
    const aggregate = await this.prisma.motivoPerda.aggregate({ _max: { ordem: true } });
    return (aggregate._max.ordem ?? 0) + 1;
  }

  async create(motivo: MotivoPerda): Promise<void> {
    try {
      await this.prisma.motivoPerda.create({
        data: {
          id: motivo.id,
          nome: motivo.nome,
          ativo: motivo.ativo,
          ordem: motivo.ordem,
          createdAt: motivo.createdAt,
          updatedAt: motivo.updatedAt,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new AppError({
          message: "Já existe um motivo com esse nome.",
          statusCode: 409,
          code: "MOTIVO_PERDA_DUPLICADO",
        });
      }
      throw error;
    }
  }

  async update(motivo: MotivoPerda): Promise<void> {
    try {
      await this.prisma.motivoPerda.update({
        where: { id: motivo.id },
        data: {
          nome: motivo.nome,
          ativo: motivo.ativo,
          ordem: motivo.ordem,
          updatedAt: motivo.updatedAt,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new AppError({
          message: "Já existe um motivo com esse nome.",
          statusCode: 409,
          code: "MOTIVO_PERDA_DUPLICADO",
        });
      }
      throw error;
    }
  }

  async delete(id: string): Promise<void> {
    await this.prisma.motivoPerda.delete({ where: { id } });
  }
}
