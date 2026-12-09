export function ehAbertura(candidato: {
  custodia: "PATIO" | "EM_VIAGEM" | "ENTRADA" | "CLIENTE";
  motivoBaixa: "VENDA" | "TROCA" | null;
  alocacaoAbertaId: string | null;
}): boolean {
  return candidato.custodia === "CLIENTE"
    && candidato.motivoBaixa == null
    && candidato.alocacaoAbertaId != null;
}
