import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import ChegaramAMaisEntradaCard from "./ChegaramAMaisEntradaCard";
import EntradaPatioCard from "./EntradaPatioCard";
import StageTrocaCard from "./StageTrocaCard";
import IbcInspecaoDrawer from "./IbcInspecaoDrawer";
import { useEntradaPatio } from "../hooks/useEntradaPatio";
import type { CargaAguardandoEntradaListItemDTO } from "../types/ibcExpedicao.types";
import type { EntradaPatioFilaItem } from "../types/ibcEntradaPatio.types";

type Props = {
  carga: CargaAguardandoEntradaListItemDTO;
  onClose: () => void;
};

export default function ExpedicaoIbcEntradaDialog({ carga, onClose }: Props) {
  const { allowed: podeOperarEntrada, concluir, vincularChecklist } = useEntradaPatio();
  const [inspecionando, setInspecionando] = useState<EntradaPatioFilaItem | null>(null);
  const titulo = carga.destino.trim() || `Carga ${carga.codCar}`;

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
            {(carga.stages ?? []).map((stage) => (
              <StageTrocaCard key={stage.id} stage={stage} />
            ))}
            {(carga.chegaramAMais ?? []).map((card) => (
              <ChegaramAMaisEntradaCard
                key={card.id}
                cardId={card.id}
                codCar={carga.codCar}
                ordem={card.ordem}
                podeApontar={podeOperarEntrada}
              />
            ))}
            {carga.entradas.map((item) => (
              <EntradaPatioCard
                key={item.id}
                item={item}
                operacao={podeOperarEntrada}
                concluindo={concluir.isPending && concluir.variables === item.ibcId}
                vinculando={vincularChecklist.isPending && vincularChecklist.variables?.ibcId === item.ibcId}
                onVincular={(checklistModeloId) => {
                  vincularChecklist.mutate({ ibcId: item.ibcId, checklistModeloId });
                }}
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
