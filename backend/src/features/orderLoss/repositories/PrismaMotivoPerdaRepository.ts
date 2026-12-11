import { Prisma, PrismaClient } from "@prisma/client";
import {
  MotivoPerdaNomeDuplicadoError,
  type MotivoPerda,
  type MotivoPerdaRepository,
} from "./MotivoPerdaRepository";

function toMotivo(row: { id: string; nome: string; ativo: boolean }): MotivoPerda {
  return {
    id: row.id,
    nome: row.nome,
    ativo: row.ativo,
  };
}

function rethrow(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    throw new MotivoPerdaNomeDuplicadoError();
  }
  throw error;
}

export class PrismaMotivoPerdaRepository implements MotivoPerdaRepository {
  constructor(private readonly prisma: PrismaClient = new PrismaClient()) {}

  async list(): Promise<MotivoPerda[]> {
    const rows = await this.prisma.motivoPerda.findMany();
    return rows.map(toMotivo);
  }

  async findById(id: string): Promise<MotivoPerda | null> {
    const row = await this.prisma.motivoPerda.findUnique({ where: { id } });
    return row ? toMotivo(row) : null;
  }

  async insert(input: { nome: string; ativo: boolean }): Promise<MotivoPerda> {
    try {
      const row = await this.prisma.motivoPerda.create({
        data: {
          nome: input.nome,
          ativo: input.ativo,
        },
      });
      return toMotivo(row);
    } catch (error) {
      rethrow(error);
    }
  }

  async save(motivo: MotivoPerda): Promise<MotivoPerda> {
    try {
      const row = await this.prisma.motivoPerda.update({
        where: { id: motivo.id },
        data: {
          nome: motivo.nome,
          ativo: motivo.ativo,
        },
      });
      return toMotivo(row);
    } catch (error) {
      rethrow(error);
    }
  }

  async remove(id: string): Promise<void> {
    await this.prisma.motivoPerda.delete({ where: { id } });
  }
}
