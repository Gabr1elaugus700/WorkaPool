type VinculoAtivo = { ativo: boolean; checklistModeloId: string };

/** Sem `checklistModeloIds`, todo vínculo ativo (inspeção manual no cadastro). Com a lista, só esses modelos — a Entrada no pátio passa os de ENTRADA_PATIO. */
export function vinculosAtivosParaInspecao<T extends VinculoAtivo>(
  vinculos: readonly T[],
  checklistModeloIds?: readonly string[],
): T[] {
  return vinculos.filter(
    (vinculo) =>
      vinculo.ativo &&
      (checklistModeloIds == null || checklistModeloIds.includes(vinculo.checklistModeloId)),
  );
}
