import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import CargaIbcPreparacaoEtapa from "./CargaIbcPreparacaoEtapa";
import FecharExpedicaoButton from "./FecharExpedicaoButton";
import { useCargaExpedicaoDetalhe } from "../hooks/useCargaExpedicaoDetalhe";
import { useContainersCarga } from "../hooks/useContainersCarga";

type Props = {
  codCar: number;
  onClose: () => void;
};

export default function ExpedicaoIbcPrepararDialog({ codCar, onClose }: Props) {
  const carga = useCargaExpedicaoDetalhe(codCar, true);
  const paleta = useContainersCarga(codCar);
  const detalhe = carga.detalhe;
  const titulo = detalhe?.destino.trim() || `Carga ${codCar}`;

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[90vh] w-[min(1100px,calc(100vw-2rem))] max-w-none overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
          <DialogDescription>Carga {codCar}. Vincule os containers que saem nesta viagem.</DialogDescription>
        </DialogHeader>
        {carga.loading || detalhe == null ? (
          <p className="text-sm text-muted-foreground">
            {carga.error ? carga.error.message : "Carregando carga…"}
          </p>
        ) : (
          <>
            <div className="flex justify-end">
              <FecharExpedicaoButton
                podeFechar={detalhe.podeFecharExpedicao}
                loading={carga.fechando}
                onFechar={() => {
                  void carga.fecharExpedicao().then((fechou) => {
                    if (fechou) onClose();
                  });
                }}
              />
            </div>
            <CargaIbcPreparacaoEtapa
              detalhe={detalhe}
              mutationsLocked={detalhe.temExpedicao}
              substituidoNotice={carga.substituidoNotice}
              paleta={paleta.data ?? null}
              paletaCarregando={paleta.isLoading}
              paletaErro={paleta.error instanceof Error ? paleta.error.message : null}
              anuncio={carga.anuncio}
              onRecarregarPaleta={() => {
                void paleta.refetch();
              }}
              onAllocate={carga.vincular}
              onDeallocate={carga.desvincular}
            />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
