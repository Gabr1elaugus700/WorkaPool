import type { z } from "zod";
import { aberturaPainelSchemas } from "../schemas/aberturaPainel.schemas";
import type { AberturaPainel } from "../types/AberturaPainel.types";

export type AberturaPainelResponse = z.infer<typeof aberturaPainelSchemas.painel>;

/** O documento do use case já sai com `ficouEm` em ISO. O mapper não acrescenta campo. */
export function toAberturaPainelResponse(painel: AberturaPainel): AberturaPainelResponse {
  return {
    cards: {
      total: painel.cards.total,
      noPrazo: painel.cards.noPrazo,
      atencao: painel.cards.atencao,
      prazoVencido: painel.cards.prazoVencido,
    },
    clientes: painel.clientes.map((cliente) => ({
      codCli: cliente.codCli,
      cliente: cliente.cliente,
      quantidade: cliente.quantidade,
      piorFaixa: cliente.piorFaixa,
      ibcs: cliente.ibcs.map((ibc) => ({
        identificador: ibc.identificador,
        ficouEm: ibc.ficouEm,
        diasNoCliente: ibc.diasNoCliente,
        faixa: ibc.faixa,
        codRep: ibc.codRep,
      })),
    })),
  };
}
