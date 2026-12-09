import ApontarAberturaChegaramAMais from "./ApontarAberturaChegaramAMais";
import ApontarVendaChegaramAMais from "./ApontarVendaChegaramAMais";
import IbcStationCard from "./IbcStationCard";

type Props = {
  cardId: string;
  codCar: number;
  ordem: number;
  podeApontar?: boolean;
};

export default function ChegaramAMaisEntradaCard({ cardId, codCar, ordem, podeApontar = false }: Props) {
  return (
    <IbcStationCard
      station="entrada"
      title="Chegaram a mais"
      meta={<p>Carga {codCar}</p>}
    >
      <p className="text-sm text-muted-foreground">Sem identificador.</p>
      <span className="sr-only">Card {ordem + 1}</span>
      {podeApontar ? (
        <>
          <ApontarAberturaChegaramAMais cardId={cardId} />
          <ApontarVendaChegaramAMais cardId={cardId} />
        </>
      ) : null}
    </IbcStationCard>
  );
}
