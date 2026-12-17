import { Button } from "@/components/ui/button";
import { useAlertasPedidoAbertura } from "../hooks/useAlertasPedidoAbertura";

export function AlertasPedidoAberturaLista() {
  const { data, isLoading, isError, dispensar } = useAlertasPedidoAbertura();

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Carregando alertas…</p>;
  }

  if (isError) {
    return <p className="text-sm text-destructive">Não foi possível carregar os alertas.</p>;
  }

  const alertas = data?.alertas ?? [];
  if (alertas.length === 0) return null;

  return (
    <section className="space-y-3" aria-label="Alertas de pedido com abertura">
      {alertas.map((alerta) => (
        <article key={alerta.id} className="rounded-lg border border-border bg-card p-4 shadow-sm">
          <h2 className="text-sm font-semibold text-foreground">Alerta de pedido com abertura</h2>
          <p className="mt-2 whitespace-pre-line text-sm text-foreground">{alerta.texto}</p>
          <Button
            type="button"
            variant="outline"
            className="mt-3"
            disabled={dispensar.isPending && dispensar.variables === alerta.id}
            onClick={() => {
              dispensar.mutate(alerta.id);
            }}
          >
            Dispensar
          </Button>
        </article>
      ))}
    </section>
  );
}
