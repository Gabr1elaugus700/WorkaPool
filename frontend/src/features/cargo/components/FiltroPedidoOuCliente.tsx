import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";

type Props = {
  value: string;
  onTextoChange: (texto: string) => void;
};

export function FiltroPedidoOuCliente({ value, onTextoChange }: Props) {
  return (
    <div className="relative w-full min-w-0">
      <Search
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
      <Input
        value={value}
        onChange={(event) => onTextoChange(event.target.value)}
        placeholder="Número ou nome do cliente"
        autoComplete="off"
        aria-label="Número do pedido ou nome do cliente"
        className="pl-9"
      />
    </div>
  );
}
