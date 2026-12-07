import { useEffect, useRef, useState } from "react";
import DefaultLayout from "@/layout/DefaultLayout";
import { useAuth } from "@/auth/AuthContext";
import ExpedicaoIbcAccessDeniedAlert from "../components/ExpedicaoIbcAccessDeniedAlert";
import GestaoIbcHeader from "../components/GestaoIbcHeader";
import CadastroIbcSectionError from "../components/CadastroIbcSectionError";
import CadastroIbcSectionSkeleton from "../components/CadastroIbcSectionSkeleton";
import IbcChecklistCatalogoPanel from "../components/IbcChecklistCatalogoPanel";
import IbcChecklistsSection from "../components/IbcChecklistsSection";
import { useIbcChecklistItens } from "../hooks/useIbcChecklistItens";
import { useIbcChecklists } from "../hooks/useIbcChecklists";
import type { IbcChecklistItemDTO } from "../types/ibcChecklist.types";
import {
  IBC_CADASTRO_WRITE_ROLES,
  canWriteIbcCadastro,
} from "../utils/ibcCadastroPermissions";
import { CHECKLIST_AVULSO_AJUDA } from "../utils/ibcChecklist.utils";
import { toError } from "../utils/toError";

export default function ChecklistsIbcView() {
  const { user } = useAuth();
  const allowed = canWriteIbcCadastro(user?.role);
  const itens = useIbcChecklistItens(allowed);
  const checklists = useIbcChecklists(allowed);
  const [editingItem, setEditingItem] = useState<IbcChecklistItemDTO | null>(null);
  const itemInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!editingItem) return;
    itemInputRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    itemInputRef.current?.focus({ preventScroll: true });
  }, [editingItem]);

  if (!allowed) {
    return (
      <ExpedicaoIbcAccessDeniedAlert
        targetPhrase="os Checklists de IBC"
        requiredRoles={IBC_CADASTRO_WRITE_ROLES}
      />
    );
  }

  const catalogo = itens.query.data ?? [];
  const listaChecklists = checklists.query.data ?? [];

  return (
    <DefaultLayout>
      <div className="space-y-4">
        <GestaoIbcHeader />
        <p className="max-w-prose text-sm text-muted-foreground">
          Cadastre os itens de inspeção e monte checklists nomeados com itens ordenados e notas
          mínimas. Item crítico vale em qualquer checklist. {CHECKLIST_AVULSO_AJUDA}
        </p>

        <div className="grid gap-4 lg:grid-cols-2">
          {itens.query.isLoading ? (
            <CadastroIbcSectionSkeleton rows={6} />
          ) : itens.query.error ? (
            <CadastroIbcSectionError
              message={toError(itens.query.error).message}
              onRetry={() => {
                void itens.query.refetch();
              }}
            />
          ) : (
            <IbcChecklistCatalogoPanel
              itens={catalogo}
              saving={itens.isSaving}
              editing={editingItem}
              inputRef={itemInputRef}
              onCreate={itens.createItem}
              onUpdate={itens.updateItem}
              onCancelEdit={() => setEditingItem(null)}
              onEdit={setEditingItem}
              onToggleAtivo={(item) => {
                void itens.updateItem(item.id, { ativo: !item.ativo }).catch(() => undefined);
              }}
            />
          )}

          {checklists.query.isLoading ? (
            <CadastroIbcSectionSkeleton rows={6} />
          ) : checklists.query.error ? (
            <CadastroIbcSectionError
              message={toError(checklists.query.error).message}
              onRetry={() => {
                void checklists.query.refetch();
              }}
            />
          ) : (
            <IbcChecklistsSection
              checklists={listaChecklists}
              catalogo={catalogo}
              saving={checklists.isSaving}
              onLoad={checklists.loadChecklist}
              onCreate={checklists.createChecklist}
              onUpdate={checklists.updateChecklist}
            />
          )}
        </div>
      </div>
    </DefaultLayout>
  );
}
