import {
  MotivoPerdaNomeDuplicadoError,
  type MotivoPerda,
  type MotivoPerdaRepository,
} from "../repositories/MotivoPerdaRepository";
import {
  assertPodeGerenciarMotivoPerda,
  findNomeDuplicado,
  motivoNaoEncontrado,
  nomeDuplicado,
  nomeObrigatorio,
  type MotivoPerdaActor,
} from "./motivoPerdaRules";

export type UpdateMotivoPerdaInput = {
  nome?: string;
  ativo?: boolean;
};

export class UpdateMotivoPerdaUseCase {
  constructor(private readonly repository: MotivoPerdaRepository) {}

  async execute(
    actor: MotivoPerdaActor,
    id: string,
    input: UpdateMotivoPerdaInput,
  ): Promise<MotivoPerda> {
    assertPodeGerenciarMotivoPerda(actor);
    const current = await this.repository.findById(id);
    if (!current) {
      throw motivoNaoEncontrado();
    }

    const nome = input.nome === undefined ? current.nome : nomeObrigatorio(input.nome);
    if (nome !== current.nome) {
      const rows = await this.repository.list();
      if (findNomeDuplicado(rows, nome, current.id)) {
        throw nomeDuplicado();
      }
    }

    try {
      return await this.repository.save({
        id: current.id,
        nome,
        ativo: input.ativo === undefined ? current.ativo : input.ativo,
      });
    } catch (error) {
      if (error instanceof MotivoPerdaNomeDuplicadoError) {
        throw nomeDuplicado();
      }
      throw error;
    }
  }
}
