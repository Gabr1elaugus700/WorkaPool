import type { MotivoPerdaRepository } from "../repositories/MotivoPerdaRepository";
import {
  assertPodeGerenciarMotivoPerda,
  motivoNaoEncontrado,
  type MotivoPerdaActor,
} from "./motivoPerdaRules";

export class DeleteMotivoPerdaUseCase {
  constructor(private readonly repository: MotivoPerdaRepository) {}

  async execute(actor: MotivoPerdaActor, id: string): Promise<void> {
    assertPodeGerenciarMotivoPerda(actor);
    const current = await this.repository.findById(id);
    if (!current) {
      throw motivoNaoEncontrado();
    }
    await this.repository.remove(id);
  }
}
