import { CargaSituacao } from "../types/cargo.types";
import { UserRole } from "../types/roles.types";

const somenteAberta: readonly CargaSituacao[] = [CargaSituacao.ABERTA];

const abertaESolicitada: readonly CargaSituacao[] = [
  CargaSituacao.ABERTA,
  CargaSituacao.SOLICITADA,
];

/**
 * Mesa de /cargas. Histórico (FECHADA, CANCELADA, ENTREGUE) fica de fora.
 * SOLICITADA só entra para quem não é VENDAS.
 */
export const cargasEmMontagem = {
  situacoesPara(role: UserRole | undefined): readonly CargaSituacao[] {
    if (role === "VENDAS") {
      return somenteAberta;
    }
    return abertaESolicitada;
  },
};
