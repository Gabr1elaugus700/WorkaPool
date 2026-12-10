import { AppError } from "../../../utils/AppError";
import { IMotivoPerdaRepository } from "../repositories/IMotivoPerdaRepository";
import { MotivoPerdaRepository } from "../repositories/MotivoPerdaRepository";

export class DeleteMotivoPerdaUseCase {
  constructor(
    private readonly motivos: IMotivoPerdaRepository = new MotivoPerdaRepository(),
  ) {}

  async execute(id: string): Promise<void> {
    const motivo = await this.motivos.findById(id);
    if (!motivo) {
      throw new AppError({
        message: "Motivo de perda não encontrado.",
        statusCode: 404,
        code: "MOTIVO_PERDA_NAO_ENCONTRADO",
      });
    }

    const usos = await this.motivos.countJustificativas(id);
    if (usos > 0) {
      throw new AppError({
        message: "Desative o motivo. Ele já foi usado em justificativas.",
        statusCode: 409,
        code: "MOTIVO_PERDA_EM_USO",
      });
    }

    await this.motivos.delete(id);
  }
}
