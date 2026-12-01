import type { FicouNaViagem } from "./planejarFechamentoViagem";
import type { NovoLancamentoSaldoIbc } from "../types/saldoIbc.types";

/** Dívida +1 por IBC de empréstimo que ficou no cliente. Venda e retorno não entram. */
export function montarLancamentosDividaDaVolta(input: {
  ficaram: readonly FicouNaViagem[];
  codRepDe: (numPed: string) => number | null;
  expedicaoIbcId: string;
  codCar: number;
  actorId: string;
}): NovoLancamentoSaldoIbc[] {
  return input.ficaram
    .filter((ficou) => ficou.modalidade === "EMPRESTIMO")
    .map((ficou) => ({
      tipo: "DIVIDA",
      quantidade: 1,
      codRep: input.codRepDe(ficou.numPed),
      codCli: ficou.codCli,
      cliente: ficou.cliente,
      numPed: ficou.numPed,
      ibcId: ficou.ibcId,
      identificador: ficou.identificador,
      expedicaoIbcId: input.expedicaoIbcId,
      codCar: input.codCar,
      motivo: null,
      actorId: input.actorId,
    }));
}
