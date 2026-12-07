import type { IbcChecklistItemDTO, IbcChecklistItemTipo } from "../types/ibcChecklist.types";

export type IbcChecklistCatalogoTipoFiltro = "TODOS" | IbcChecklistItemTipo;

export type IbcChecklistCatalogoFiltro = {
  query: string;
  tipo: IbcChecklistCatalogoTipoFiltro;
  somenteAtivos: boolean;
};

export function filterIbcChecklistCatalogo(
  itens: IbcChecklistItemDTO[],
  filtro: IbcChecklistCatalogoFiltro,
): IbcChecklistItemDTO[] {
  const query = filtro.query.trim().toLowerCase();
  return itens.filter((item) => {
    if (filtro.somenteAtivos && !item.ativo) return false;
    if (filtro.tipo !== "TODOS" && item.tipo !== filtro.tipo) return false;
    if (query && !item.descricao.toLowerCase().includes(query)) return false;
    return true;
  });
}
