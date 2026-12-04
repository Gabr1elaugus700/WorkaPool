import { useDraggable } from "@dnd-kit/core";
import { Pedido } from "../types/cargo.types";
import { GripVertical, Lock, UserRound, Weight } from "lucide-react";
import formatWeight from "@/utils/formatWeight";

const ADMIN_CODREP = 999;

type Props = {
  pedido: Pedido;
  codRepUsuarioLogado: number;
  produtos?: {
    nome: string;
    derivacao: string;
    peso: number;
  }[];
  viewMode?: "full" | "summary";
  isDraggable?: boolean;
  compact?: boolean;
};

const pedidoCardVisual = {
  mine: {
    shell: "border-green-600 bg-green-50",
    accent: "text-green-800",
    identity: "border-green-700 bg-white text-slate-950",
    sellerChip: "bg-green-800 text-white",
  },
  other: {
    shell: "border-slate-700 bg-slate-50",
    accent: "text-slate-800",
    identity: "border-slate-500 bg-white text-slate-950",
    sellerChip: "bg-slate-900 text-white",
  },
  blocked: {
    shell: "border-red-600 bg-red-50",
    accent: "text-red-800",
    identity: "border-red-700 bg-white text-slate-950",
    sellerChip: "bg-red-800 text-white",
  },
} as const;

function canViewPedidoCompleto(
  codRepUsuarioLogado: number,
  codRepPedido: number,
) {
  return (
    codRepUsuarioLogado === ADMIN_CODREP || codRepUsuarioLogado === codRepPedido
  );
}

export default function PedidoCard({
  pedido,
  codRepUsuarioLogado,
  produtos,
  isDraggable = true,
  compact = false,
}: Props) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({
      id: pedido.id,
      data: { pedido },
      disabled: !isDraggable,
    });

  const style = transform
    ? { transform: `translate(${transform.x}px, ${transform.y}px)`, zIndex: 50 }
    : undefined;

  const canViewFullData =
    pedido.codRep !== undefined
      ? canViewPedidoCompleto(codRepUsuarioLogado, pedido.codRep)
      : false;

  // Se quiser que a permissão prevaleça sobre o viewMode:
  const isOther = !canViewFullData;

  // Se quiser permitir resumo mesmo para quem pode ver tudo, use esta linha no lugar da de cima:
  // const isOther = !canViewFullData || viewMode === "summary";

  const isBlocked = pedido.bloqueado === "S";

  // Pedidos bloqueados só podem ser arrastados se forem do vendedor logado
  const canDragBlocked = isBlocked && canViewFullData;
  const effectivelyDraggable = isDraggable && (!isBlocked || canDragBlocked);

  const getStatus = () => {
    if (isBlocked) return "blocked";
    if (isOther) return "other";
    return "mine";
  };

  const status = getStatus();
  const visual = pedidoCardVisual[status];

  const statusIcon = effectivelyDraggable ? (
    <GripVertical className={`h-3.5 w-3.5 shrink-0 ${visual.accent}`} />
  ) : isBlocked ? (
    <Lock className={`h-3.5 w-3.5 shrink-0 ${visual.accent}`} />
  ) : null;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`w-full min-w-0 max-w-full overflow-hidden rounded-lg border-2 p-2 ${visual.shell} transition-shadow ${
        isDragging ? "shadow-xl opacity-80" : "shadow-sm"
      } ${!effectivelyDraggable ? "cursor-not-allowed opacity-70" : "cursor-grab active:cursor-grabbing"}`}
      {...(effectivelyDraggable ? { ...listeners, ...attributes } : {})}
    >
      {isOther ? (
        <>
          <div className="mb-1.5 flex min-w-0 items-center justify-center gap-1.5 text-sm font-bold text-slate-950">
            {statusIcon}
            <span className="min-w-0 truncate">{pedido.cidade}</span>
          </div>
          <div className="flex items-center gap-2 text-slate-600">
            <UserRound className="h-8 w-8 shrink-0 opacity-60" />
            <div className="min-w-0">
              <p className="truncate font-bold text-slate-950">{pedido.vendedor}</p>
              <p className="flex items-center gap-1 text-sm">
                <Weight className="h-3 w-3 shrink-0" />
                {formatWeight(pedido.peso)}
              </p>
            </div>
          </div>
        </>
      ) : (
        <>
          <div
            className={`flex min-w-0 items-start gap-1.5 overflow-hidden rounded-md border px-2.5 py-2 ${visual.identity}`}
          >
            {statusIcon ? <span className="mt-0.5">{statusIcon}</span> : null}
            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 items-baseline gap-1.5">
                <span className="min-w-0 truncate text-xs font-semibold uppercase tracking-wide text-slate-600">
                  {pedido.cidade}
                </span>
                <span className="shrink-0 text-slate-400" aria-hidden="true">
                  -
                </span>
                <span className="shrink-0 text-base font-bold tabular-nums leading-none">
                  {pedido.numPed}
                </span>
              </div>
              <p
                className="mt-1 line-clamp-2 break-words text-sm font-semibold leading-snug"
                title={pedido.cliente}
              >
                {pedido.cliente}
              </p>
            </div>
          </div>

          <div className="mt-2 space-y-1 text-xs">
            <p>
              <span
                className={`inline-flex max-w-full items-center gap-1.5 rounded-full px-2 py-0.5 text-xs ${visual.sellerChip}`}
                title={pedido.vendedor}
              >
                <UserRound className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="shrink-0 font-medium">Vendedor</span>
                <span className="min-w-0 truncate font-bold">{pedido.vendedor}</span>
              </span>
            </p>
            <p className="text-muted-foreground">
              Peso total:{" "}
              <span className="font-semibold text-foreground">
                {formatWeight(pedido.peso)}
              </span>
            </p>

            {!compact &&
              produtos &&
              produtos.map((prod, idx) => (
                <div key={idx} className="mt-1 border-t border-border pt-1">
                  <p className="break-words font-semibold text-foreground">{prod.nome}</p>
                  <p className="break-words text-muted-foreground">
                    Derivação: {prod.derivacao} • Peso:{" "}
                    {formatWeight(prod.peso)}
                  </p>
                </div>
              ))}
          </div>
        </>
      )}
    </div>
  );
}
