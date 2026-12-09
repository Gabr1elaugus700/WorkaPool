import { useCadastrarIbcChegaramAMais } from "../hooks/useCadastrarIbcChegaramAMais";
import { useIbcProdutoConfig } from "../hooks/useIbcProdutoConfig";
import { ibcPlacaCadastro } from "../utils/ibcPlacaCadastro";
import ApontarAberturaChegaramAMais from "./ApontarAberturaChegaramAMais";
import ApontarVendaChegaramAMais from "./ApontarVendaChegaramAMais";
import CadastroIbcChegaramAMais from "./CadastroIbcChegaramAMais";
import IbcStationCard from "./IbcStationCard";

type Props = {
  cardId: string;
  codCar: number;
  ordem: number;
  podeApontar?: boolean;
};

export default function ChegaramAMaisEntradaCard({
  cardId,
  codCar,
  ordem,
  podeApontar = false,
}: Props) {
  const configQuery = useIbcProdutoConfig(true);
  const cadastrar = useCadastrarIbcChegaramAMais(cardId);
  const grupos = ibcPlacaCadastro.grupos(configQuery.query.data);
  const universalCorHex = ibcPlacaCadastro.universalCor(configQuery.query.data);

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
      <CadastroIbcChegaramAMais
        idPrefix={cardId}
        grupos={grupos}
        universalCorHex={universalCorHex}
        submitting={cadastrar.isPending}
        onSubmit={async (payload) => {
          await cadastrar.mutateAsync(payload);
        }}
      />
    </IbcStationCard>
  );
}
