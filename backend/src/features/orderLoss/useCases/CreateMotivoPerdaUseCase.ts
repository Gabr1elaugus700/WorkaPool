import {
  MotivoPerdaNomeDuplicadoError,
  type MotivoPerda,
  type MotivoPerdaRepository,
} from "../repositories/MotivoPerdaRepository";
import {
  assertPodeGerenciarMotivoPerda,
  findNomeDuplicado,
  nomeDuplicado,
  nomeObrigatorio,
  type MotivoPerdaActor,
} from "./motivoPerdaRules";

export class CreateMotivoPerdaUseCase {
  constructor(private readonly repository: MotivoPerdaRepository) {}

  async execute(actor: MotivoPerdaActor, input: { nome: string }): Promise<MotivoPerda> {
    assertPodeGerenciarMotivoPerda(actor);
    const nome = nomeObrigatorio(input.nome);
    const rows = await this.repository.list();
    if (findNomeDuplicado(rows, nome)) {
      throw nomeDuplicado();
    }
    try {
      return await this.repository.insert({ nome, ativo: true });
    } catch (error) {
      if (error instanceof MotivoPerdaNomeDuplicadoError) {
        throw nomeDuplicado();
      }
      throw error;
    }
  }
}
