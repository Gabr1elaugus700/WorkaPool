import { useState } from "react";
import PedidoDropzone from "./PedidoDropzone";
import PedidoCard from "./PedidoCard";
import { Pedido } from "../types/cargo.types";
import { UserRole } from "../types/roles.types";
import { filterPedidosByNumPed } from "../utils/filterPedidosByNumPed";

type Props = {
  pedidos: Pedido[];
  loading: boolean;
  userRole?: UserRole;
  codRepUsuarioLogado?: number;
};

/**
 * Seção que exibe a lista de pedidos soltos (sem carga)
 */
export default function PedidosSection({
  pedidos,
  loading,
  userRole,
  codRepUsuarioLogado,
}: Props) {
  const [numeroPedido, setNumeroPedido] = useState("");

  if (userRole === "ALMOX") {
    return null;
  }

  if (loading) {
    return (
      <div className="text-center text-lg text-muted-foreground">
        Carregando pedidos...
      </div>
    );
  }

  const pedidosFiltrados = filterPedidosByNumPed(pedidos, numeroPedido);
  const temCriterio = numeroPedido.replace(/\D/g, "").length > 0;

  return (
    <PedidoDropzone
      numeroPedido={numeroPedido}
      onNumeroPedidoChange={setNumeroPedido}
    >
      {temCriterio && pedidosFiltrados.length === 0 ? (
        <p className="col-span-full text-center text-sm text-muted-foreground">
          Nenhum pedido com esse número.
        </p>
      ) : (
        pedidosFiltrados.map((pedido) => (
          <PedidoCard
            key={pedido.id}
            pedido={pedido}
            produtos={pedido.produtos || []}
            viewMode="full"
            isDraggable={true}
            codRepUsuarioLogado={codRepUsuarioLogado || 999}
          />
        ))
      )}
    </PedidoDropzone>
  );
}
