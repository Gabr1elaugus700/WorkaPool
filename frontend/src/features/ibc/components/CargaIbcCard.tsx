import {
  Calendar,
  Check,
  ChevronLeft,
  ClipboardList,
  FileText,
  Package,
  User,
} from "lucide-react";
import { Link } from "react-router-dom";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useReabrirViagem } from "../hooks/useReabrirViagem";
import CancelarInspecaoEntradaButton from "./CancelarInspecaoEntradaButton";
import { formatCount } from "@/utils/formatCount";
import { formatIsoDateLabel, formatIsoDayMonthTimeLabel } from "@/utils/formatDate";
import ExportarRelatorioViagemButton from "./ExportarRelatorioViagemButton";
import type {
  CargaAguardandoEntradaListItemDTO,
  CargaEmViagemListItemDTO,
  CargaExpedicaoListItemDTO,
  CargaKanbanLinhaDTO,
} from "../types/ibcExpedicao.types";
import type { EntradaPatioFilaItem } from "../types/ibcEntradaPatio.types";
import {
  entradaPatioOrigemLabel,
  entradaProntaParaConcluir,
} from "../utils/ibcEntradaPatio.utils";

type Props =
  | { variant: "aguardando"; item: CargaExpedicaoListItemDTO }
  | { variant: "em-viagem"; item: CargaEmViagemListItemDTO }
  | { variant: "entrada"; item: CargaAguardandoEntradaListItemDTO; podeReabrirViagem?: boolean };

const HEADER_ICON_BUTTON =
  "h-8 w-8 shrink-0 border-2 bg-transparent shadow-none";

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
            <p className="flex min-w-0 items-center gap-2 text-sm font-medium text-foreground">
              <FileText className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
              <span className="truncate">
                <span className="text-muted-foreground">#{linha.numPed}</span>
                <span className="mx-1.5 text-muted-foreground">·</span>
                {linha.cliente}
              </span>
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

function LinhasEntrada({ entradas }: { entradas: readonly EntradaPatioFilaItem[] }) {
  if (entradas.length === 0) return null;

  return (
    <ul className="divide-y divide-border rounded-md border border-border bg-background">
      {entradas.map((entrada) => {
        const pronta = entradaProntaParaConcluir(entrada);
        return (
          <li
            key={entrada.id}
            className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5"
          >
            <div className="min-w-0 space-y-1.5">
              <p className="flex min-w-0 items-center gap-2 text-sm font-medium text-foreground">
                <Package className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
                <span className="truncate">{entrada.identificador}</span>
              </p>
              <Badge
                variant="outline"
                className="gap-1 border-border bg-secondary/60 font-medium text-secondary-foreground"
              >
                {entradaPatioOrigemLabel[entrada.origem]}
              </Badge>
            </div>
            <Badge
              variant={pronta ? "default" : "secondary"}
              className="shrink-0 font-medium"
            >
              {pronta ? "Pronto" : "Pendente"}
            </Badge>
          </li>
        );
      })}
    </ul>
  );
}

function Avancar({ to, label }: { to: string; label: string }) {
  return (
    <Button
      asChild
      variant="outline"
      size="icon"
      className={`${HEADER_ICON_BUTTON} border-primary bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground`}
    >
      <Link to={to} aria-label={label}>
        <Check className="h-4 w-4" aria-hidden />
      </Link>
    </Button>
  );
}

function VoltarParaEmViagem({ codCar }: { codCar: number }) {
  const reabrir = useReabrirViagem();

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Voltar para em viagem"
          disabled={reabrir.isPending}
          className={`${HEADER_ICON_BUTTON} border-amber-700 bg-amber-500/10 text-amber-700 hover:bg-amber-700 hover:text-amber-50`}
        >
          <ChevronLeft className="h-4 w-4" aria-hidden />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Voltar para em viagem?</AlertDialogTitle>
          <AlertDialogDescription>
            A viagem volta para Em viagem. As entradas pendentes são canceladas e a conciliação pode ser corrigida.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction disabled={reabrir.isPending} onClick={() => reabrir.mutate(codCar)}>
            Confirmar
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function Voltar({ to, label }: { to: string; label: string }) {
  return (
    <Button
      asChild
      variant="outline"
      size="icon"
      className={`${HEADER_ICON_BUTTON} border-amber-700 bg-amber-500/10 text-amber-700 hover:bg-amber-700 hover:text-amber-50`}
    >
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
      : props.variant === "entrada"
        ? `Voltou ${formatIsoDayMonthTimeLabel(props.item.viagemFechadaEm)}`
        : formatIsoDateLabel(props.item.previsaoSaida.slice(0, 10));

  const avancar =
    props.variant === "aguardando" ? (
      <Avancar to={`/expedicao-ibc/${item.codCar}/preparacao`} label="Em viagem" />
    ) : props.variant === "em-viagem" ? (
      <Avancar to={`/expedicao-ibc/${item.codCar}/fechar-viagem`} label="Entrada no pátio" />
    ) : (
      <Avancar to={`/expedicao-ibc/${item.codCar}/entrada`} label="Dar entrada" />
    );

  return (
    <article className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4 text-card-foreground shadow-sm">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h3 className="text-base font-semibold leading-snug tracking-tight text-foreground">
            {destino}
          </h3>
          <p className="text-sm text-muted-foreground">Carga {item.codCar}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {props.variant === "em-viagem" ? (
            <Voltar to={`/expedicao-ibc/${item.codCar}/preparacao`} label="Voltar para preparação" />
          ) : null}
          {props.variant === "entrada" && props.podeReabrirViagem ? (
            <>
              <CancelarInspecaoEntradaButton codCar={item.codCar} />
              <VoltarParaEmViagem codCar={item.codCar} />
            </>
          ) : null}
          {props.variant === "em-viagem" ? (
            <ExportarRelatorioViagemButton
              codCar={item.codCar}
              rotulo="Reimprimir relatório de viagem"
              aparencia="pdf"
            />
          ) : null}
          {avancar}
        </div>
      </header>

      <div className="flex flex-wrap gap-2">
        <MetaBadge icon={Calendar}>{dataBadge}</MetaBadge>
        {props.variant !== "entrada" ? (
          <MetaBadge icon={ClipboardList}>
            {formatCount(props.item.quantidadePedidos, "pedido", "pedidos")}
          </MetaBadge>
        ) : null}
        <MetaBadge icon={Package}>{formatCount(totalIbcs, "IBC", "IBCs")}</MetaBadge>
      </div>

      {props.variant === "entrada" ? (
        <LinhasEntrada entradas={props.item.entradas} />
      ) : (
        <LinhasPedido linhas={props.item.linhas} />
      )}
    </article>
  );
}
