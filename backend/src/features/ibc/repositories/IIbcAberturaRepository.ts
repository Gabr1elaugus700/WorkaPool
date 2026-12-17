import type { LinhaAbertura } from "../types/AberturaPainel.types";

/** Porta de leitura. Não aplica escopo de representante nem a faixa. */
export interface IIbcAberturaRepository {
  listar(): Promise<LinhaAbertura[]>;
}
