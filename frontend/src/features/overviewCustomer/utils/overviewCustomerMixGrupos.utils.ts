import type { OverviewCustomerMixGrupo } from "../types/overviewCustomerMixGrupos.types";

// Label shown for a derivação (embalagem) row in the tree. A sale line with no
// codder carries an empty derivationCode (the empty string is its identity on
// the wire); rendering "Derivação " with nothing after it looks broken, so an
// empty/blank code falls back to a clear pt-BR label. Non-empty codders are
// shown verbatim — "25" and "25C" stay distinct.
export function formatDerivacaoLabel(derivationCode: string): string {
  if (derivationCode.trim().length === 0) {
    return "Derivação (sem embalagem)";
  }
  return `Derivação ${derivationCode}`;
}

// Search speaks the grupo/embalagem vocabulary: it matches the group name
// (desgrp), the group code (codgrp) and each packaging code (codder). It never
// touches codpro — the internal product code is not even part of the DTO.
//
// A group is kept when its name/code matches OR any of its derivações' codder
// matches. When the group itself matches, all its derivações stay; when only a
// codder matches, the group is narrowed to the matching derivações so the tree
// reveals exactly what the term hit.
export function filterMixGruposBySearchTerm(
  rows: OverviewCustomerMixGrupo[],
  searchTerm: string,
): OverviewCustomerMixGrupo[] {
  const normalized = searchTerm.trim().toLowerCase();
  if (normalized.length === 0) {
    return rows;
  }

  const result: OverviewCustomerMixGrupo[] = [];
  for (const row of rows) {
    const groupMatches =
      row.groupName.toLowerCase().includes(normalized) ||
      row.groupCode.toLowerCase().includes(normalized);

    if (groupMatches) {
      result.push(row);
      continue;
    }

    const matchedDerivacoes = row.derivacoes.filter((derivacao) =>
      derivacao.derivationCode.toLowerCase().includes(normalized),
    );

    if (matchedDerivacoes.length > 0) {
      result.push({ ...row, derivacoes: matchedDerivacoes });
    }
  }

  return result;
}
