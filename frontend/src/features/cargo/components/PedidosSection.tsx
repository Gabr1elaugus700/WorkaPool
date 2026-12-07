import PedidoDropzone from "./PedidoDropzone";
import PedidoCard from "./PedidoCard";
import { FiltroPedidoOuCliente } from "./FiltroPedidoOuCliente";
import { Pedido } from "../types/cargo.types";
import { UserRole } from "../types/roles.types";
import { pedidoCombinaComBusca } from "../utils/pedidoCombinaComBusca";

type Props = {
  pedidos: Pedido[];
  loading: boolean;
  userRole?: UserRole;
  codRepUsuarioLogado?: number;
  textoFiltro: string;
  onTextoFiltroChange: (texto: string) => void;
};

/**
 * Seção que exibe a lista de pedidos soltos (sem carga)
 */
export default function PedidosSection({
  pedidos,
  loading,
  userRole,
  codRepUsuarioLogado,
  textoFiltro,
  onTextoFiltroChange,
}: Props) {
  const filtro = (
    <FiltroPedidoOuCliente
      value={textoFiltro}
      onTextoChange={onTextoFiltroChange}
    />
  );

  if (userRole === "ALMOX") {
    return (
      <div className="mb-4 w-full rounded-lg border-2 bg-card p-6 shadow">
        {filtro}
      </div>
    );
  }

  if (loading) {
    return (
      <div className="text-center text-lg text-muted-foreground">
        Carregando pedidos...
      </div>
    );
  }

  const pedidosFiltrados = pedidos.filter((pedido) =>
    pedidoCombinaComBusca(pedido, textoFiltro),
  );
  const temCriterio = textoFiltro.trim().length > 0;

  return (
    <PedidoDropzone filtro={filtro}>
      {temCriterio && pedidosFiltrados.length === 0 ? (
        <p className="col-span-full text-center text-sm text-muted-foreground">
          Nenhum pedido com esse número ou nome de cliente.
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
