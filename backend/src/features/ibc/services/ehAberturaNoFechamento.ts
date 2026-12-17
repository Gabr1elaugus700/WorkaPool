/**
 * Abertura que existia no Fechar Carga. Não é a do painel: a custódia de agora
 * não entra, e quem voltou depois do fechamento continua contando.
 */
export type LinhaAberturaNoFechamento = {
  emprestimoIniciadoEm: Date | null;
  encerradaEm: Date | null;
  motivoBaixa: string | null;
  baixadoEm: Date | null;
  convertedToContainerId: string | null;
};

export function ehAberturaNoFechamento(
  linha: LinhaAberturaNoFechamento,
  fechadaEm: Date,
): boolean {
  if (linha.emprestimoIniciadoEm === null || linha.emprestimoIniciadoEm >= fechadaEm) {
    return false;
  }
  if (linha.encerradaEm !== null && linha.encerradaEm <= fechadaEm) {
    return false;
  }
  return (
    linha.motivoBaixa !== "VENDA" &&
    linha.baixadoEm === null &&
    linha.convertedToContainerId === null
  );
}
