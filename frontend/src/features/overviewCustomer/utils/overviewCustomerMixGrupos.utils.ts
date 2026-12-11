import type { OverviewCustomerMixGrupo } from "../types/overviewCustomerMixGrupos.types";

// Search matches the grupo vocabulary (desgrp / codgrp), never codpro — the
// product code is intentionally hidden from this view.
export function filterMixGruposBySearchTerm(
  rows: OverviewCustomerMixGrupo[],
  searchTerm: string,
): OverviewCustomerMixGrupo[] {
  const normalized = searchTerm.trim().toLowerCase();
  if (normalized.length === 0) {
    return rows;
  }
  return rows.filter(
    (row) =>
      row.groupName.toLowerCase().includes(normalized) ||
      row.groupCode.toLowerCase().includes(normalized),
  );
}
