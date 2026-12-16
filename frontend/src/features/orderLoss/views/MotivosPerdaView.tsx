import { toast } from "sonner";
import DefaultLayout from "@/layout/DefaultLayout";
import { MotivosPerdaForm } from "../components/MotivosPerdaForm";
import { MotivosPerdaTable } from "../components/MotivosPerdaTable";
import { useMotivosPerda } from "../hooks/useMotivosPerda";
import type { MotivoPerda } from "../types/motivoPerda.types";

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export function MotivosPerdaView() {
  const { query, createMotivo, updateMotivo, removeMotivo } = useMotivosPerda();
  const pendingId = updateMotivo.isPending
    ? updateMotivo.variables?.id ?? null
    : removeMotivo.isPending
      ? removeMotivo.variables ?? null
      : null;

  async function handleCreate(nome: string) {
    try {
      await createMotivo.mutateAsync(nome);
      toast.success("Motivo cadastrado");
    } catch (error) {
      toast.error(errorMessage(error, "Não foi possível cadastrar o motivo"));
      throw error;
    }
  }

  async function handleRename(id: string, nome: string) {
    try {
      await updateMotivo.mutateAsync({ id, changes: { nome } });
      toast.success("Nome atualizado");
    } catch (error) {
      toast.error(errorMessage(error, "Não foi possível editar o motivo"));
      throw error;
    }
  }

  async function handleToggle(motivo: MotivoPerda) {
    try {
      await updateMotivo.mutateAsync({ id: motivo.id, changes: { ativo: !motivo.ativo } });
      toast.success(motivo.ativo ? "Motivo desativado" : "Motivo ativado");
    } catch (error) {
      toast.error(errorMessage(error, "Não foi possível alterar a situação"));
    }
  }

  async function handleDelete(motivo: MotivoPerda) {
    const confirmed = window.confirm(
      `Excluir ${motivo.nome}? Só é possível quando nenhuma justificativa usa esse motivo.`,
    );
    if (!confirmed) return;
    try {
      await removeMotivo.mutateAsync(motivo.id);
      toast.success("Motivo excluído");
    } catch (error) {
      toast.error(errorMessage(error, "Não foi possível excluir o motivo"));
    }
  }

  return (
    <DefaultLayout>
      <div className="mx-auto w-full max-w-4xl space-y-6 px-2 py-4 sm:px-4">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold">Motivos de Perda</h1>
          <p className="text-sm text-muted-foreground">
            Cadastre o nome e ative ou desative cada motivo. Inativo continua nesta tela e sai da lista de ativos.
          </p>
        </div>

        <section className="rounded-lg border border-border bg-card p-4 shadow-sm">
          <MotivosPerdaForm pending={createMotivo.isPending} onCreate={handleCreate} />
        </section>

        <section className="rounded-lg border border-border bg-card p-4 shadow-sm">
          {query.isLoading ? (
            <div className="space-y-2" aria-busy="true" aria-label="Carregando motivos">
              <div className="h-10 animate-pulse rounded-md bg-muted" />
              <div className="h-10 animate-pulse rounded-md bg-muted" />
              <div className="h-10 animate-pulse rounded-md bg-muted" />
            </div>
          ) : query.isError ? (
            <p className="text-sm text-destructive">
              {errorMessage(query.error, "Não foi possível carregar os motivos.")}
            </p>
          ) : (
            <MotivosPerdaTable
              motivos={query.data ?? []}
              pendingId={pendingId}
              onRename={handleRename}
              onToggle={handleToggle}
              onDelete={handleDelete}
            />
          )}
        </section>
      </div>
    </DefaultLayout>
  );
}

export default MotivosPerdaView;
