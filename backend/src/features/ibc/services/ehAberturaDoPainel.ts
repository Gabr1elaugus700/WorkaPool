import type { LinhaAbertura } from "../types/AberturaPainel.types";

/**
 * Abertura do painel: no cliente, sem venda, sem baixa, sem substituição,
 * com a estadia aberta e o instante em que o container ficou.
 */
export function ehAberturaDoPainel(
  linha: LinhaAbertura,
): linha is LinhaAbertura & { ficouEm: Date } {
  return (
    linha.custodia === "CLIENTE" &&
    linha.motivoBaixa !== "VENDA" &&
    linha.baixadoEm === null &&
    linha.convertedToContainerId === null &&
    linha.alocacaoEncerradaEm === null &&
    linha.ficouEm != null
  );
}
