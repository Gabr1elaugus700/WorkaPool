import { useMemo, useState, type Ref } from "react";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  CreateIbcChecklistItemInput,
  IbcChecklistItemDTO,
  UpdateIbcChecklistItemInput,
} from "../types/ibcChecklist.types";
import {
  filterIbcChecklistCatalogo,
  type IbcChecklistCatalogoTipoFiltro,
} from "../utils/filterIbcChecklistCatalogo";
import IbcChecklistCatalogoLista from "./IbcChecklistCatalogoLista";
import IbcChecklistItemForm from "./IbcChecklistItemForm";

type Props = {
  itens: IbcChecklistItemDTO[];
  saving: boolean;
  editing: IbcChecklistItemDTO | null;
  inputRef?: Ref<HTMLInputElement>;
  onCreate: (input: CreateIbcChecklistItemInput) => Promise<unknown>;
  onUpdate: (id: string, input: UpdateIbcChecklistItemInput) => Promise<unknown>;
  onCancelEdit: () => void;
  onEdit: (item: IbcChecklistItemDTO) => void;
  onToggleAtivo: (item: IbcChecklistItemDTO) => void;
};

export default function IbcChecklistCatalogoPanel({
  itens,
  saving,
  editing,
  inputRef,
  onCreate,
  onUpdate,
  onCancelEdit,
  onEdit,
  onToggleAtivo,
}: Props) {
  const [query, setQuery] = useState("");
  const [tipo, setTipo] = useState<IbcChecklistCatalogoTipoFiltro>("TODOS");
  const [somenteAtivos, setSomenteAtivos] = useState(true);

  const filtrados = useMemo(
    () => filterIbcChecklistCatalogo(itens, { query, tipo, somenteAtivos }),
    [itens, query, tipo, somenteAtivos],
  );

  return (
    <section className="flex min-h-[28rem] flex-col rounded-lg border border-border bg-card">
      <header className="space-y-3 border-b border-border p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold tracking-tight">Catálogo de itens</h2>
          <Badge variant="secondary" className="rounded-sm">
            {filtrados.length}
          </Badge>
        </div>
        <IbcChecklistItemForm
          key={editing?.id ?? "novo"}
          editing={editing}
          saving={saving}
          inputRef={inputRef}
          onCreate={onCreate}
          onUpdate={onUpdate}
          onCancelEdit={onCancelEdit}
        />
        <div className="flex flex-wrap items-center gap-2">
          <Input
            className="max-w-xs"
            placeholder="Buscar…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Buscar itens do catálogo"
          />
          <Select
            value={tipo}
            onValueChange={(value) => setTipo(value as IbcChecklistCatalogoTipoFiltro)}
          >
            <SelectTrigger className="w-[8.5rem]" aria-label="Filtrar por tipo">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="TODOS">Todos</SelectItem>
              <SelectItem value="NUMERICO">Numérico</SelectItem>
              <SelectItem value="SIM_NAO">Sim/não</SelectItem>
            </SelectContent>
          </Select>
          <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Checkbox
              checked={somenteAtivos}
              onCheckedChange={(checked) => setSomenteAtivos(checked === true)}
            />
            Só ativos
          </label>
        </div>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <IbcChecklistCatalogoLista
          itens={filtrados}
          saving={saving}
          onEdit={onEdit}
          onToggleAtivo={onToggleAtivo}
        />
      </div>
    </section>
  );
}
