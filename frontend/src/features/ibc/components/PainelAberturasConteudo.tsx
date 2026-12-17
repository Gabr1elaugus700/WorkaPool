import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { formatDaysSinceLastPurchase, formatIsoDateLabel } from "@/utils/formatDate";
import type { AberturaPainel, FaixaPrazo } from "../types/aberturaPainel.types";
import { rotuloQuantidade } from "../utils/rotuloQuantidadeContainers";

type Props = {
  painel: AberturaPainel;
  podeVerSaldo: boolean;
  saldoTo: string;
};

const ROTULO_FAIXA: Record<FaixaPrazo, string> = {
  NO_PRAZO: "No prazo",
  ATENCAO: "Atenção",
  PRAZO_VENCIDO: "Prazo vencido",
};

const CLASSE_FAIXA: Record<FaixaPrazo, string> = {
  NO_PRAZO: "border-primary text-primary",
  ATENCAO: "border-amber-600 text-amber-800 dark:text-amber-200",
  PRAZO_VENCIDO: "border-destructive text-destructive",
};

function rotuloCliente(cliente: string | null): string {
  return cliente ?? "Cliente sem nome";
}

function rotuloRepresentante(codRep: number | null): string {
  return codRep == null ? "Sem representante" : `Representante ${codRep}`;
}

export default function PainelAberturasConteudo({ painel, podeVerSaldo, saldoTo }: Props) {
  const cards = [
    { rotulo: "Total", valor: painel.cards.total, classe: "text-foreground" },
    { rotulo: "No prazo", valor: painel.cards.noPrazo, classe: "text-primary" },
    { rotulo: "Atenção", valor: painel.cards.atencao, classe: "text-amber-800 dark:text-amber-200" },
    { rotulo: "Prazo vencido", valor: painel.cards.prazoVencido, classe: "text-destructive" },
  ];

  return (
    <div className="space-y-4">
      {podeVerSaldo ? (
        <div className="flex justify-end">
          <Button asChild variant="outline">
            <Link to={saldoTo}>Saldo</Link>
          </Button>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {cards.map((card) => (
          <section key={card.rotulo} className="rounded-lg border border-border bg-card p-4 shadow-sm">
            <p className="text-sm text-muted-foreground">{card.rotulo}</p>
            <p className={`mt-1 text-2xl font-semibold tabular-nums ${card.classe}`}>{card.valor}</p>
          </section>
        ))}
      </div>

      {painel.cards.total === 0 ? (
        <div>
          <p className="text-sm text-muted-foreground">Nenhum container está com um cliente.</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Quando um container ficar no cliente, a linha aparece aqui.
          </p>
        </div>
      ) : (
        painel.clientes.map((cliente) => (
          <section
            key={cliente.codCli ?? "sem-cod"}
            className="overflow-hidden rounded-lg border border-border bg-card shadow-sm"
          >
            <header className="flex flex-wrap items-baseline justify-between gap-3 border-b border-border px-4 py-3">
              <h2 className="text-base font-semibold text-foreground">{rotuloCliente(cliente.cliente)}</h2>
              <p className={`text-sm font-medium ${CLASSE_FAIXA[cliente.piorFaixa]}`}>
                {rotuloQuantidade(cliente.quantidade)} · {ROTULO_FAIXA[cliente.piorFaixa]}
              </p>
            </header>
            <ul className="divide-y divide-border">
              {cliente.ibcs.map((ibc) => (
                <li
                  key={ibc.identificador}
                  className={`flex flex-wrap items-baseline justify-between gap-3 border-l-4 px-4 py-3 ${CLASSE_FAIXA[ibc.faixa]}`}
                >
                  <div>
                    <p className="text-sm font-medium text-foreground">{ibc.identificador}</p>
                    <p className="text-sm text-muted-foreground">
                      Ficou em {formatIsoDateLabel(ibc.ficouEm.slice(0, 10))} ·{" "}
                      {formatDaysSinceLastPurchase(ibc.diasNoCliente)}
                    </p>
                  </div>
                  <p className="text-sm text-muted-foreground">{rotuloRepresentante(ibc.codRep)}</p>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
