import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import CargaIbcFecharViagemEtapa from "./CargaIbcFecharViagemEtapa";
import { useConciliacaoViagem } from "../hooks/useConciliacaoViagem";
import { useContainersCarga } from "../hooks/useContainersCarga";

type Props = {
  codCar: number;
  destino: string;
  onClose: () => void;
};

export default function ExpedicaoIbcFecharViagemDialog({ codCar, destino, onClose }: Props) {
  const paleta = useContainersCarga(codCar);
  const conciliacao = useConciliacaoViagem(codCar, true, onClose);
  const viagem = conciliacao.viagem;
  const titulo = destino.trim() || `Carga ${codCar}`;

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[90vh] w-[min(1100px,calc(100vw-2rem))] max-w-none overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Fechar viagem</DialogTitle>
          <DialogDescription>
            {titulo}. Carga {codCar}. Concilie o retorno antes de fechar.
          </DialogDescription>
        </DialogHeader>
        {viagem ? (
          <CargaIbcFecharViagemEtapa
            viagem={viagem}
            grupos={paleta.data?.grupos ?? []}
            chegaramAMaisLinhas={conciliacao.chegaramAMaisLinhas}
            trocaAberta={conciliacao.trocaAberta}
            aviso={conciliacao.aviso}
            salvando={conciliacao.salvando}
            fechada={conciliacao.fechada}
            marcados={conciliacao.marcados}
            total={conciliacao.total}
            podeFechar={conciliacao.podeFechar}
            divergencias={conciliacao.divergencias}
            pedindoConfirmacao={conciliacao.pedindoConfirmacao}
            onAlternarDestino={conciliacao.alternarDestino}
            onPedirTroca={conciliacao.pedirTroca}
            onMarcarContainerNovo={conciliacao.marcarContainerNovo}
            onConfirmarTroca={conciliacao.confirmarTroca}
            onCancelarTroca={conciliacao.cancelarTroca}
            onAdicionarExcedente={conciliacao.adicionarExcedente}
            onRemoverExcedente={conciliacao.removerExcedente}
            onSalvar={() => void conciliacao.salvarAndamento()}
            onFechar={() => void conciliacao.fecharViagem()}
            onConfirmarFechamento={() => void conciliacao.confirmarFechamento()}
            onCancelarConfirmacao={conciliacao.cancelarConfirmacao}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            {conciliacao.error ? conciliacao.error.message : "Carregando viagem…"}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
