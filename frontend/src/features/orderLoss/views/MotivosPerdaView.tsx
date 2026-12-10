import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import DefaultLayout from "@/layout/DefaultLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { MotivoPerda } from "../types/orderLoss.types";
import { motivosPerdaService } from "../services/motivosPerdaService";

type FormState = {
  id: string | null;
  nome: string;
  ordem: string;
  ativo: boolean;
};

const emptyForm: FormState = { id: null, nome: "", ordem: "", ativo: true };

export const MotivosPerdaView = () => {
  const [motivos, setMotivos] = useState<MotivoPerda[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);

  const fetchMotivos = useCallback(async () => {
    try {
      setLoading(true);
      const data = await motivosPerdaService.list(false);
      setMotivos(data);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Erro ao carregar motivos";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchMotivos();
  }, [fetchMotivos]);

  const openCreate = () => {
    setForm(emptyForm);
    setFormOpen(true);
  };

  const openEdit = (motivo: MotivoPerda) => {
    setForm({
      id: motivo.id,
      nome: motivo.nome,
      ordem: String(motivo.ordem),
      ativo: motivo.ativo,
    });
    setFormOpen(true);
  };

  const save = async () => {
    const nome = form.nome.trim();
    if (nome.length < 2) {
      toast.error("O nome deve ter pelo menos 2 caracteres");
      return;
    }
    const ordemInformada = form.ordem.trim();
    const ordem = ordemInformada === "" ? undefined : Number(ordemInformada);
    if (ordem !== undefined && (!Number.isInteger(ordem) || ordem < 0)) {
      toast.error("A ordem deve ser um inteiro zero ou maior");
      return;
    }

    setSaving(true);
    try {
      if (form.id) {
        await motivosPerdaService.update(form.id, { nome, ordem, ativo: form.ativo });
        toast.success("Motivo atualizado");
      } else {
        await motivosPerdaService.create({ nome, ordem });
        toast.success("Motivo cadastrado");
      }
      setFormOpen(false);
      await fetchMotivos();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Erro ao salvar motivo";
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const toggleAtivo = async (motivo: MotivoPerda) => {
    try {
      await motivosPerdaService.update(motivo.id, { ativo: !motivo.ativo });
      await fetchMotivos();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Erro ao alterar o motivo";
      toast.error(message);
    }
  };

  const remove = async (motivo: MotivoPerda) => {
    try {
      await motivosPerdaService.remove(motivo.id);
      toast.success("Motivo excluído");
      await fetchMotivos();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Erro ao excluir o motivo";
      toast.error(message);
    }
  };

  return (
    <DefaultLayout>
      <div className="space-y-6 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold">Motivos de perda</h1>
            <p className="text-sm text-muted-foreground">
              A lista ativa aparece na justificativa do vendedor sem novo deploy.
            </p>
          </div>
          <Button onClick={openCreate}>Novo motivo</Button>
        </div>

        {loading ? (
          <div className="space-y-2 rounded-lg border border-border bg-card p-4">
            <div className="h-10 animate-pulse rounded-md bg-muted" />
            <div className="h-10 animate-pulse rounded-md bg-muted" />
            <div className="h-10 animate-pulse rounded-md bg-muted" />
          </div>
        ) : (
          <div className="rounded-lg border border-border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Ordem</TableHead>
                  <TableHead>Nome</TableHead>
                  <TableHead>Situação</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {motivos.map((motivo) => (
                  <TableRow key={motivo.id}>
                    <TableCell>{motivo.ordem}</TableCell>
                    <TableCell>{motivo.nome}</TableCell>
                    <TableCell>{motivo.ativo ? "Ativo" : "Inativo"}</TableCell>
                    <TableCell className="space-x-2 text-right">
                      <Button variant="outline" size="sm" onClick={() => openEdit(motivo)}>
                        Editar
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => void toggleAtivo(motivo)}>
                        {motivo.ativo ? "Desativar" : "Reativar"}
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => void remove(motivo)}>
                        Excluir
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {motivos.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} className="text-muted-foreground">
                      Nenhum motivo cadastrado.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{form.id ? "Editar motivo" : "Novo motivo"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="motivo-nome">Nome</Label>
              <Input
                id="motivo-nome"
                value={form.nome}
                maxLength={80}
                onChange={(event) => setForm((current) => ({ ...current, nome: event.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="motivo-ordem">Ordem</Label>
              <Input
                id="motivo-ordem"
                inputMode="numeric"
                value={form.ordem}
                onChange={(event) => setForm((current) => ({ ...current, ordem: event.target.value }))}
              />
            </div>
            {form.id && (
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.ativo}
                  onChange={(event) => setForm((current) => ({ ...current, ativo: event.target.checked }))}
                />
                Ativo na lista do vendedor
              </label>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setFormOpen(false)} disabled={saving}>
                Cancelar
              </Button>
              <Button onClick={() => void save()} disabled={saving}>
                {saving ? "Salvando..." : "Salvar"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </DefaultLayout>
  );
};
