import { useId } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Props = {
  value: string;
  onTextoChange: (texto: string) => void;
};

export function FiltroPedidoOuCliente({ value, onTextoChange }: Props) {
  const id = useId();

  return (
    <div className="flex w-full min-w-0 flex-col gap-1.5">
      <Label htmlFor={id}>Número do pedido ou nome do cliente</Label>
      <Input
        id={id}
        value={value}
        onChange={(event) => onTextoChange(event.target.value)}
        placeholder="Número ou nome do cliente"
        autoComplete="off"
      />
    </div>
  );
}
