import { Role } from "@prisma/client";
import { assertCanLerAberturas } from "../permissions/assertCanLerAberturas";
import type { IIbcAberturaRepository } from "../repositories/IIbcAberturaRepository";
import { montarPainelAberturas } from "../services/montarPainelAberturas";
import type { AberturaPainel } from "../types/AberturaPainel.types";

export type ListAberturasPainelInput = {
  role: Role;
  codRep?: number;
  /** Relógio da leitura. O default é o instante real. */
  now?: Date;
};

/**
 * Lista as Aberturas agora, já escopadas ao leitor.
 * Não grava custódia e não escreve o saldo.
 */
export class ListAberturasPainelUseCase {
  constructor(private readonly aberturas: IIbcAberturaRepository) {}

  async execute(input: ListAberturasPainelInput): Promise<AberturaPainel> {
    const escopo = assertCanLerAberturas(input.role, input.codRep);
    const now = input.now ?? new Date();
    if (escopo.tipo === "nenhum") {
      return montarPainelAberturas([], now, escopo);
    }
    const linhas = await this.aberturas.listar();
    return montarPainelAberturas(linhas, now, escopo);
  }
}
