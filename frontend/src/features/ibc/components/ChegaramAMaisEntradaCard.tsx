import ApontarAberturaChegaramAMais from "./ApontarAberturaChegaramAMais";
import IbcStationCard from "./IbcStationCard";

type Props = {
  cardId: string;
  codCar: number;
  ordem: number;
  operacao?: boolean;
};

export default function ChegaramAMaisEntradaCard({ cardId, codCar, ordem, operacao = false }: Props) {
  return (
    <IbcStationCard
      station="entrada"
      title="Chegaram a mais"
      meta={<p>Carga {codCar}</p>}
    >
      <p className="text-sm text-muted-foreground">Sem identificador.</p>
      <span className="sr-only">Card {ordem + 1}</span>
      {operacao ? <ApontarAberturaChegaramAMais cardId={cardId} /> : null}
    </IbcStationCard>
  );
}
