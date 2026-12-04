import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { IbcChecklistItemDTO } from "../types/ibcChecklist.types";
import { labelRegraChecklistItem, labelTipoChecklistItem } from "../utils/ibcChecklistLabels";

type Props = {
  itens: IbcChecklistItemDTO[];
  saving: boolean;
  onEdit: (item: IbcChecklistItemDTO) => void;
  onToggleAtivo: (item: IbcChecklistItemDTO) => void;
};

export default function IbcChecklistCatalogoLista({ itens, saving, onEdit, onToggleAtivo }: Props) {
  if (itens.length === 0) {
    return (
      <p className="px-3 py-8 text-center text-sm text-muted-foreground">Nenhum item neste filtro.</p>
    );
  }

  return (
    <ul className="divide-y divide-border">
      {itens.map((item) => (
        <li key={item.id} className="flex items-start gap-2 px-3 py-2 text-sm">
          <div className="min-w-0 flex-1">
            <p className={`font-medium ${item.ativo ? "" : "text-muted-foreground line-through"}`}>
              {item.descricao}
            </p>
            <p className="text-xs text-muted-foreground">
              {labelTipoChecklistItem(item.tipo)} · {labelRegraChecklistItem(item)}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
            {item.critico ? (
              <Badge variant="destructive" className="rounded-sm text-[10px]">
                Crítico
              </Badge>
            ) : null}
            <Badge variant="outline" className="rounded-sm text-[10px]">
              {item.ativo ? "Ativo" : "Inativo"}
            </Badge>
            <Button type="button" variant="ghost" size="sm" disabled={saving} onClick={() => onEdit(item)}>
              Editar
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={saving}
              onClick={() => onToggleAtivo(item)}
            >
              {item.ativo ? "Desativar" : "Ativar"}
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
