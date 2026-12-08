import { useState } from "react";
import { useAuth } from "@/auth/AuthContext";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import EntradaPatioCard from "./EntradaPatioCard";
import StageTrocaCard from "./StageTrocaCard";
import IbcInspecaoDrawer from "./IbcInspecaoDrawer";
import { useEntradaPatio } from "../hooks/useEntradaPatio";
import { useReabrirViagem } from "../hooks/useReabrirViagem";
import type { CargaAguardandoEntradaListItemDTO } from "../types/ibcExpedicao.types";
import type { EntradaPatioFilaItem } from "../types/ibcEntradaPatio.types";

type Props = {
  carga: CargaAguardandoEntradaListItemDTO;
  onClose: () => void;
};

export default function ExpedicaoIbcEntradaDialog({ carga, onClose }: Props) {
  const { user } = useAuth();
  const { concluir } = useEntradaPatio();
  const reabrir = useReabrirViagem();
  const [inspecionando, setInspecionando] = useState<EntradaPatioFilaItem | null>(null);
  const titulo = carga.destino.trim() || `Carga ${carga.codCar}`;
  const podeReabrir = user?.role === "ADMIN" || user?.role === "GERENTE_DPTO";
  const podeOperarEntrada = user?.role !== "GERENTE_DPTO";

  return (
    <>
      <Dialog open onOpenChange={(aberto) => { if (!aberto) onClose(); }}>
        <DialogContent className="max-h-[90vh] w-[min(1100px,calc(100vw-2rem))] max-w-none overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Entrada no pátio</DialogTitle>
            <DialogDescription>
              {titulo}. Carga {carga.codCar}. Inspecione e conclua cada container que voltou.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            {podeReabrir ? (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button type="button" variant="outline" className="self-start">
                    Voltar para em viagem
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Voltar para em viagem?</AlertDialogTitle>
                    <AlertDialogDescription>
                      A viagem volta para Em viagem. As entradas pendentes são canceladas e a conciliação pode ser corrigida.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <AlertDialogAction
                      disabled={reabrir.isPending}
                      onClick={() => {
                        reabrir.mutate(carga.codCar, { onSuccess: () => onClose() });
                      }}
                    >
                      Confirmar
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            ) : null}
            {(carga.stages ?? []).map((stage) => (
              <StageTrocaCard key={stage.id} stage={stage} />
            ))}
            {carga.entradas.map((item) => (
              <EntradaPatioCard
                key={item.id}
                item={item}
                operacao={podeOperarEntrada}
                concluindo={concluir.isPending && concluir.variables === item.ibcId}
                onInspecionar={setInspecionando}
                onConcluir={(entrada) => {
                  void concluir.mutate(entrada.ibcId);
                }}
              />
            ))}
          </div>
        </DialogContent>
      </Dialog>
      <IbcInspecaoDrawer
        open={inspecionando != null}
        ibc={inspecionando ? { id: inspecionando.ibcId, identificador: inspecionando.identificador } : null}
        checklistModeloIds={
          inspecionando ? inspecionando.checklists.map((checklist) => checklist.checklistModeloId) : undefined
        }
        onClose={() => setInspecionando(null)}
      />
    </>
  );
}
