import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { MotivoPerda } from "../types/motivoPerda.types";

type MotivosPerdaTableProps = {
  motivos: MotivoPerda[];
  pendingId: string | null;
  onRename: (id: string, nome: string) => Promise<void>;
  onToggle: (motivo: MotivoPerda) => Promise<void>;
  onDelete: (motivo: MotivoPerda) => Promise<void>;
};

export function MotivosPerdaTable({
  motivos,
  pendingId,
  onRename,
  onToggle,
  onDelete,
}: MotivosPerdaTableProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");

  function startEdit(motivo: MotivoPerda) {
    setEditingId(motivo.id);
    setDraft(motivo.nome);
  }

  async function saveEdit(id: string) {
    try {
      await onRename(id, draft);
      setEditingId(null);
      setDraft("");
    } catch {
      // A view já mostrou o erro.
    }
  }

  if (motivos.length === 0) {
    return <p className="text-sm text-muted-foreground">Nenhum motivo cadastrado.</p>;
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Nome</TableHead>
          <TableHead>Situação</TableHead>
          <TableHead className="text-right">Ações</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {motivos.map((motivo) => {
          const pending = pendingId === motivo.id;
          const editing = editingId === motivo.id;
          return (
            <TableRow key={motivo.id}>
              <TableCell>
                {editing ? (
                  <Input
                    aria-label={`Nome de ${motivo.nome}`}
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    disabled={pending}
                  />
                ) : (
                  motivo.nome
                )}
              </TableCell>
              <TableCell>
                <Badge variant={motivo.ativo ? "success" : "outline"}>
                  {motivo.ativo ? "Ativo" : "Inativo"}
                </Badge>
              </TableCell>
              <TableCell>
                <div className="flex flex-wrap justify-end gap-2">
                  {editing ? (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        disabled={pending || draft.trim().length === 0}
                        onClick={() => void saveEdit(motivo.id)}
                      >
                        Salvar
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={pending}
                        onClick={() => setEditingId(null)}
                      >
                        Cancelar
                      </Button>
                    </>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={pending}
                      onClick={() => startEdit(motivo)}
                    >
                      Editar
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={pending}
                    onClick={() => void onToggle(motivo)}
                  >
                    {motivo.ativo ? "Desativar" : "Ativar"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    disabled={pending}
                    onClick={() => void onDelete(motivo)}
                  >
                    Excluir
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
