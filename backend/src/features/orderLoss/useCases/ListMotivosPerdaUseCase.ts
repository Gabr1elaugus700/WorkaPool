import type { MotivoPerda, MotivoPerdaRepository } from "../repositories/MotivoPerdaRepository";
import { podeVerMotivosInativos, type MotivoPerdaActor } from "./motivoPerdaRules";

export class ListMotivosPerdaUseCase {
  constructor(private readonly repository: MotivoPerdaRepository) {}

  async execute(actor: MotivoPerdaActor): Promise<MotivoPerda[]> {
    const rows = await this.repository.list();
    const visible = podeVerMotivosInativos(actor.role)
      ? rows
      : rows.filter((row) => row.ativo);

    return [...visible].sort((left, right) =>
      left.nome.localeCompare(right.nome, "pt-BR", { sensitivity: "base" }),
    );
  }
}
