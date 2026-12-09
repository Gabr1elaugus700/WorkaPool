import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useApontarAberturaChegaramAMais } from "../hooks/useApontarAberturaChegaramAMais";

type Props = {
  cardId: string;
};

export default function ApontarAberturaChegaramAMais({ cardId }: Props) {
  const estado = useApontarAberturaChegaramAMais(cardId);
  const campoId = `busca-abertura-${cardId}`;

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        estado.buscar();
      }}
    >
      <label className="text-sm text-muted-foreground" htmlFor={campoId}>
        Abertura em aberto
      </label>
      <div className="flex flex-wrap gap-2">
        <Input
          id={campoId}
          value={estado.busca}
          placeholder="Código do container"
          onChange={(event) => estado.setBusca(event.target.value)}
        />
        <Button type="submit" variant="outline" disabled={estado.buscando}>
          Buscar
        </Button>
      </div>
      {estado.aviso ? <p className="text-sm text-destructive">{estado.aviso}</p> : null}
      {estado.buscou && estado.aberturas.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma abertura em aberto.</p>
      ) : null}
      {estado.aberturas.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {estado.aberturas.map((abertura) => (
            <li key={abertura.ibcId} className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm">
                {abertura.identificador}
                {abertura.cliente ? ` · ${abertura.cliente}` : ""}
              </span>
              <Button
                type="button"
                disabled={estado.apontando}
                onClick={() => estado.apontar(abertura.ibcId)}
              >
                Apontar abertura
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </form>
  );
}
