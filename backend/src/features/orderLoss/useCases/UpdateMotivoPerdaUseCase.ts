import { AppError } from "../../../utils/AppError";
import { MotivoPerda } from "../entities/MotivoPerda";
import { IMotivoPerdaRepository } from "../repositories/IMotivoPerdaRepository";
import { MotivoPerdaRepository } from "../repositories/MotivoPerdaRepository";

export interface UpdateMotivoPerdaInput {
  id: string;
  nome?: string;
  ordem?: number;
  ativo?: boolean;
}

export class UpdateMotivoPerdaUseCase {
  constructor(
    private readonly motivos: IMotivoPerdaRepository = new MotivoPerdaRepository(),
  ) {}

  async execute(input: UpdateMotivoPerdaInput): Promise<MotivoPerda> {
    const motivo = await this.motivos.findById(input.id);
    if (!motivo) {
      throw new AppError({
        message: "Motivo de perda não encontrado.",
        statusCode: 404,
        code: "MOTIVO_PERDA_NAO_ENCONTRADO",
      });
    }

    if (input.nome !== undefined) {
      const nome = input.nome.trim();
      const existente = await this.motivos.findByNome(nome);
      if (existente && existente.id !== motivo.id) {
        throw new AppError({
          message: "Já existe um motivo com esse nome.",
          statusCode: 409,
          code: "MOTIVO_PERDA_DUPLICADO",
        });
      }
      motivo.nome = nome;
    }

    if (input.ordem !== undefined) {
      motivo.ordem = input.ordem;
    }

    if (input.ativo !== undefined) {
      motivo.ativo = input.ativo;
    }

    motivo.updatedAt = new Date();
    await this.motivos.update(motivo);
    return motivo;
  }
}
