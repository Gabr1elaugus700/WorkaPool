import ApontarVendaChegaramAMais from "./ApontarVendaChegaramAMais";
import IbcStationCard from "./IbcStationCard";

type Props = {
  codCar: number;
  ordem: number;
  cardId?: string;
  podeApontar?: boolean;
};

export default function ChegaramAMaisEntradaCard({ codCar, ordem, cardId, podeApontar = false }: Props) {
  return (
    <IbcStationCard
      station="entrada"
      title="Chegaram a mais"
      meta={<p>Carga {codCar}</p>}
    >
      <p className="text-sm text-muted-foreground">Sem identificador.</p>
      <span className="sr-only">Card {ordem + 1}</span>
      {podeApontar && cardId ? <ApontarVendaChegaramAMais cardId={cardId} /> : null}
    </IbcStationCard>
  );
}
