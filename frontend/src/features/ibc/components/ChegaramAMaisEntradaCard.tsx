import { useIbcProdutoConfig } from "../hooks/useIbcProdutoConfig";
import { useCadastrarIbcChegaramAMais } from "../hooks/useCadastrarIbcChegaramAMais";
import { ibcPlacaCadastro } from "../utils/ibcPlacaCadastro";
import CadastroIbcChegaramAMais from "./CadastroIbcChegaramAMais";
import IbcStationCard from "./IbcStationCard";

type Props = {
  cardId: string;
  codCar: number;
  ordem: number;
};

export default function ChegaramAMaisEntradaCard({ cardId, codCar, ordem }: Props) {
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
