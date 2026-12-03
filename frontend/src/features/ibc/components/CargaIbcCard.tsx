import { Calendar, ChevronLeft, ChevronRight, ClipboardList, Package, User } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatCount } from "@/utils/formatCount";
import { formatIsoDateLabel, formatIsoDayMonthTimeLabel } from "@/utils/formatDate";
import type {
  CargaAguardandoEntradaListItemDTO,
  CargaEmViagemListItemDTO,
  CargaExpedicaoListItemDTO,
  CargaKanbanLinhaDTO,
} from "../types/ibcExpedicao.types";

type Props =
  | { variant: "aguardando"; item: CargaExpedicaoListItemDTO }
  | { variant: "em-viagem"; item: CargaEmViagemListItemDTO }
  | { variant: "entrada"; item: CargaAguardandoEntradaListItemDTO };

function MetaBadge({
  icon: Icon,
  children,
}: {
  icon: typeof Calendar;
  children: string;
}) {
  return (
    <Badge
      variant="outline"
      className="gap-1.5 border-border bg-muted/40 font-medium text-muted-foreground"
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden />
      {children}
    </Badge>
  );
}

function LinhasPedido({ linhas }: { linhas: readonly CargaKanbanLinhaDTO[] }) {
  if (linhas.length === 0) return null;

  return (
    <ul className="divide-y divide-border rounded-md border border-border bg-background">
      {linhas.map((linha) => (
        <li
          key={linha.numPed}
          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5"
        >
          <div className="min-w-0 space-y-1.5">
            <p className="truncate text-sm font-medium text-foreground">
              <span className="text-muted-foreground">#{linha.numPed}</span>
              <span className="mx-1.5 text-muted-foreground">·</span>
              {linha.cliente}
            </p>
            {linha.vendedor ? (
              <Badge
                variant="outline"
                className="gap-1 border-border bg-secondary/60 font-medium text-secondary-foreground"
              >
                <User className="h-3 w-3 shrink-0" aria-hidden />
                {linha.vendedor}
              </Badge>
            ) : null}
          </div>
          <Badge variant="secondary" className="shrink-0 font-medium">
            {formatCount(linha.quantidadeIbcs, "IBC", "IBCs")}
          </Badge>
        </li>
      ))}
    </ul>
  );
}

function Avancar({ to, label, wide }: { to: string; label: string; wide: boolean }) {
  return (
    <Button asChild size="sm" className={cn(wide && "min-w-0 flex-1")}>
      <Link to={to}>
        {label}
        <ChevronRight className="h-4 w-4" aria-hidden />
      </Link>
    </Button>
  );
}

function Voltar({ to, label }: { to: string; label: string }) {
  return (
    <Button asChild variant="outline" size="icon" className="h-9 w-9 shrink-0">
      <Link to={to} aria-label={label}>
        <ChevronLeft className="h-4 w-4" aria-hidden />
      </Link>
    </Button>
  );
}

export default function CargaIbcCard(props: Props) {
  const { item } = props;
  const destino = item.destino.trim() || `Carga ${item.codCar}`;
  const totalIbcs =
    props.variant === "aguardando" ? props.item.quantidadeEsperadaTotal : props.item.quantidadeIbcs;
  const dataBadge =
    props.variant === "em-viagem"
      ? `Saiu ${formatIsoDayMonthTimeLabel(props.item.fechadoEm)}`
      : formatIsoDateLabel(props.item.previsaoSaida.slice(0, 10));

  return (
    <article className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4 text-card-foreground shadow-sm">
      <header className="space-y-1">
        <h3 className="text-base font-semibold leading-snug tracking-tight text-foreground">
          {destino}
        </h3>
        <p className="text-sm text-muted-foreground">Carga {item.codCar}</p>
      </header>

      <div className="flex flex-wrap gap-2">
        <MetaBadge icon={Calendar}>{dataBadge}</MetaBadge>
        <MetaBadge icon={ClipboardList}>
          {formatCount(item.quantidadePedidos, "pedido", "pedidos")}
        </MetaBadge>
        <MetaBadge icon={Package}>{formatCount(totalIbcs, "IBC", "IBCs")}</MetaBadge>
      </div>

      <LinhasPedido linhas={item.linhas} />

      <footer
        className={cn(
          "flex items-center gap-2 border-t border-border pt-3",
          props.variant === "aguardando" && "justify-end",
        )}
      >
        {props.variant === "em-viagem" ? (
          <Voltar to={`/expedicao-ibc/${item.codCar}/preparacao`} label="Voltar para preparação" />
        ) : null}
        {props.variant === "entrada" ? (
          <Voltar to={`/expedicao-ibc/${item.codCar}/fechar-viagem`} label="Voltar para a viagem" />
        ) : null}
        {props.variant === "aguardando" ? (
          <Avancar to={`/expedicao-ibc/${item.codCar}/preparacao`} label="Em viagem" wide={false} />
        ) : null}
        {props.variant === "em-viagem" ? (
          <Avancar to={`/expedicao-ibc/${item.codCar}/fechar-viagem`} label="Entrada no pátio" wide />
        ) : null}
        {props.variant === "entrada" ? (
          <Avancar to={`/expedicao-ibc/${item.codCar}/entrada`} label="Dar entrada" wide />
        ) : null}
      </footer>
    </article>
  );
}
