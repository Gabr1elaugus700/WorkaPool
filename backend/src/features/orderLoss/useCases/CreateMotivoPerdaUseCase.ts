import { AppError } from "../../../utils/AppError";
import { MotivoPerda } from "../entities/MotivoPerda";
import { IMotivoPerdaRepository } from "../repositories/IMotivoPerdaRepository";
import { MotivoPerdaRepository } from "../repositories/MotivoPerdaRepository";

export interface CreateMotivoPerdaInput {
  nome: string;
  ordem?: number;
}

export class CreateMotivoPerdaUseCase {
  constructor(
    private readonly motivos: IMotivoPerdaRepository = new MotivoPerdaRepository(),
  ) {}

  async execute(input: CreateMotivoPerdaInput): Promise<MotivoPerda> {
    const nome = input.nome.trim();
    const existente = await this.motivos.findByNome(nome);
    if (existente) {
      throw new AppError({
        message: "Já existe um motivo com esse nome.",
        statusCode: 409,
        code: "MOTIVO_PERDA_DUPLICADO",
      });
    }

    const ordem = input.ordem ?? (await this.motivos.nextOrdem());
    const motivo = new MotivoPerda({ nome, ordem, ativo: true });
    await this.motivos.create(motivo);
    return motivo;
  }
}
