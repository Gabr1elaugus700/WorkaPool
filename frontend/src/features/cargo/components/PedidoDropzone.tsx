import type { ReactNode } from "react";
import { useDroppable } from "@dnd-kit/core";
import { Package } from "lucide-react";

type Props = {
  children: ReactNode;
  filtro: ReactNode;
};

export default function PedidoDropzone({ children, filtro }: Props) {
  const { setNodeRef } = useDroppable({ id: "pedidos" });

  return (
    <div
      ref={setNodeRef}
      className="border-2 rounded-lg p-6 mb-4 min-h-[100px] bg-card shadow w-full col-span-2 flex flex-col items-center"
    >
      <div className="mb-4 flex w-full flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex shrink-0 items-center gap-2 sm:pb-2">
          <Package className="h-5 w-5 text-primary" />
          <h2 className="whitespace-nowrap text-xl font-bold text-foreground">
            Pedidos
          </h2>
        </div>
        <div className="min-w-0 flex-1">{filtro}</div>
      </div>
      <div className="grid w-full grid-cols-1 sm:grid-cols-2 gap-3 min-h-[100px]">
        {children}
      </div>
    </div>
  );
}
