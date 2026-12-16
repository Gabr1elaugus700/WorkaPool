import { MotivoPerda } from "../entities/MotivoPerda";
import { IMotivoPerdaRepository } from "../repositories/IMotivoPerdaRepository";
import { MotivoPerdaRepository } from "../repositories/MotivoPerdaRepository";

export interface ListMotivosPerdaInput {
  isAdmin: boolean;
  somenteAtivos: boolean;
}

export class ListMotivosPerdaUseCase {
  constructor(
    private readonly motivos: IMotivoPerdaRepository = new MotivoPerdaRepository(),
  ) {}

  async execute(input: ListMotivosPerdaInput): Promise<MotivoPerda[]> {
    const somenteAtivos = input.isAdmin ? input.somenteAtivos : true;
    return this.motivos.list(somenteAtivos);
  }
}
