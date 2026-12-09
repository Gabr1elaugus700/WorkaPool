import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useApontarVendaChegaramAMais } from "../hooks/useApontarVendaChegaramAMais";

type Props = {
  cardId: string;
};

export default function ApontarVendaChegaramAMais({ cardId }: Props) {
  const { termo, setTermo, vendas, buscando, apontando, aviso, apontar } = useApontarVendaChegaramAMais(cardId);
  const busca = termo.trim();

  return (
    <div className="flex flex-col gap-2">
      <label className="text-sm font-medium text-foreground" htmlFor={`venda-${cardId}`}>
        Buscar venda
      </label>
      <Input
        id={`venda-${cardId}`}
        value={termo}
        placeholder="Código do container"
        onChange={(event) => setTermo(event.target.value)}
        autoComplete="off"
      />
      <p className="text-sm text-muted-foreground">
        Crédito de container do representante da saída. Não abre cadastro.
      </p>
      {buscando ? <p className="text-sm text-muted-foreground">Buscando…</p> : null}
      {aviso ? <p className="text-sm text-destructive">{aviso}</p> : null}
      {busca.length > 0 && !buscando && vendas.length === 0 && !aviso ? (
        <p className="text-sm text-muted-foreground">Nenhuma venda com esse código.</p>
      ) : null}
      <ul className="flex flex-col gap-2">
        {vendas.map((venda) => (
          <li key={venda.ibcId} className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm text-foreground">
              {venda.identificador}
              {venda.cliente ? ` · ${venda.cliente}` : ""}
              {venda.codRep != null ? ` · rep. ${venda.codRep}` : ""}
            </span>
            <Button
              type="button"
              size="sm"
              disabled={apontando}
              onClick={() => apontar(venda.identificador)}
            >
              Apontar
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
