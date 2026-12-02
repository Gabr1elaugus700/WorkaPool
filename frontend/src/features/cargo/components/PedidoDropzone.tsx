import type { ReactNode } from "react";
import { useDroppable } from "@dnd-kit/core";
import { Package } from "lucide-react";
import { Input } from "@/components/ui/input";

type Props = {
  children: ReactNode;
  numeroPedido: string;
  onNumeroPedidoChange: (numeroPedido: string) => void;
};

export default function PedidoDropzone({
  children,
  numeroPedido,
  onNumeroPedidoChange,
}: Props) {
  const { setNodeRef } = useDroppable({ id: "pedidos" });

  return (
    <div
      ref={setNodeRef}
      className="border-2 rounded-lg p-6 mb-4 min-h-[100px] bg-card shadow w-full col-span-2 flex flex-col items-center"
    >
      <div className="flex items-center gap-2 mb-4">
        <Package className="h-5 w-5 text-primary" />
        <h2 className="text-xl font-bold text-foreground">Pedidos</h2>
      </div>
      <Input
        value={numeroPedido}
        onChange={(event) => onNumeroPedidoChange(event.target.value)}
        placeholder="Número do pedido"
        inputMode="numeric"
        aria-label="Número do pedido"
        className="mb-4 w-full"
      />
      <div className="grid w-full grid-cols-1 sm:grid-cols-2 gap-3 min-h-[100px]">
        {children}
      </div>
    </div>
  );
}
