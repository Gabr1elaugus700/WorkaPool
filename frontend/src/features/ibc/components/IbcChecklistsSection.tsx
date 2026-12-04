import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type {
  CreateIbcChecklistInput,
  IbcChecklistDTO,
  IbcChecklistItemDTO,
  IbcChecklistSummaryDTO,
  UpdateIbcChecklistInput,
} from "../types/ibcChecklist.types";
import type { IbcChecklistForm as FormState } from "../utils/ibcChecklist.utils";
import { formatNotaInspecao } from "../utils/ibcInspecao.utils";
import IbcChecklistForm from "./IbcChecklistForm";

type Props = {
  checklists: IbcChecklistSummaryDTO[];
  catalogo: IbcChecklistItemDTO[];
  saving: boolean;
  onLoad: (id: string) => Promise<IbcChecklistDTO>;
  onCreate: (input: CreateIbcChecklistInput) => Promise<unknown>;
  onUpdate: (id: string, input: UpdateIbcChecklistInput) => Promise<unknown>;
};

const NOVO: FormState = { nome: "", notaMinimaCritico: "", mediaMinima: "", itensIds: [] };
const notaToInput = (nota: number | null) => (nota === null ? "" : String(nota).replace(".", ","));

function resumoNotas(checklist: IbcChecklistSummaryDTO): string {
  if (checklist.notaMinimaCritico === null && checklist.mediaMinima === null) {
    return "sem itens numéricos";
  }
  return `crítico ≥ ${formatNotaInspecao(checklist.notaMinimaCritico)} · média ≥ ${formatNotaInspecao(checklist.mediaMinima)}`;
}

export default function IbcChecklistsSection({
  checklists,
  catalogo,
  saving,
  onLoad,
  onCreate,
  onUpdate,
}: Props) {
  const [editing, setEditing] = useState<{ id: string | null; form: FormState } | null>(null);

  const editar = async (id: string) => {
    const checklist = await onLoad(id).catch(() => null);
    if (!checklist) return;
    setEditing({
      id,
      form: {
        nome: checklist.nome,
        notaMinimaCritico: notaToInput(checklist.notaMinimaCritico),
        mediaMinima: notaToInput(checklist.mediaMinima),
        itensIds: [...checklist.itens].sort((a, b) => a.ordem - b.ordem).map((item) => item.itemId),
      },
    });
  };

  return (
    <section className="flex min-h-[28rem] flex-col rounded-lg border border-border bg-card">
      <header className="flex items-center justify-between gap-2 border-b border-border p-4">
        <h2 className="text-sm font-semibold tracking-tight">Montar checklist</h2>
        {editing ? null : (
          <Button type="button" size="sm" onClick={() => setEditing({ id: null, form: NOVO })}>
            Novo checklist
          </Button>
        )}
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
        {editing ? (
          <IbcChecklistForm
            key={editing.id ?? "novo"}
            initial={editing.form}
            catalogo={catalogo}
            saving={saving}
            onCancel={() => setEditing(null)}
            onSubmit={async (payload) => {
              await (editing.id ? onUpdate(editing.id, payload) : onCreate(payload));
              setEditing(null);
            }}
          />
        ) : null}

        {checklists.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum checklist cadastrado.</p>
        ) : (
          <ul className="divide-y divide-border rounded-md border border-border">
            {checklists.map((checklist) => (
              <li
                key={checklist.id}
                className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 flex-wrap items-center gap-2 text-sm">
                  <span className="font-medium">{checklist.nome}</span>
                  {!checklist.ativo ? (
                    <Badge variant="outline" className="rounded-sm text-[10px]">
                      Inativo
                    </Badge>
                  ) : null}
                  <span className="text-muted-foreground">
                    {checklist.totalItens} itens · {resumoNotas(checklist)}
                  </span>
                </div>
                <div className="flex gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={saving}
                    onClick={() => void editar(checklist.id)}
                  >
                    Editar
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={saving}
                    onClick={() => void onUpdate(checklist.id, { ativo: !checklist.ativo }).catch(() => undefined)}
                  >
                    {checklist.ativo ? "Desativar" : "Ativar"}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
