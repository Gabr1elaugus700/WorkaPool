import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { ClassificacaoTroca } from "../types/conciliacaoViagem.types";

type Props = {
  identificadorLinha: string;
  onConfirmar: (classificacao: ClassificacaoTroca, identificadorVoltou: string) => void;
  onCancelar: () => void;
};

export default function TrocaClassificacaoDialog({ identificadorLinha, onConfirmar, onCancelar }: Props) {
  const [identificador, setIdentificador] = useState("");
  const proprio = identificador.trim().toUpperCase() === identificadorLinha.trim().toUpperCase();

  return (
    <Dialog open onOpenChange={(aberto) => { if (!aberto) onCancelar(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Troca do container {identificadorLinha}</DialogTitle>
          <DialogDescription>
            Informe o container que voltou. Se nada voltou, a troca fica futura. Sem código, o container espera cadastro na entrada.
          </DialogDescription>
        </DialogHeader>
        <label className="block text-sm text-foreground" htmlFor="identificador-voltou">
          Identificador do que voltou
          <input
            id="identificador-voltou"
            className="mt-1 h-9 w-full rounded-md border border-border bg-background px-2 text-sm"
            value={identificador}
            onChange={(event) => setIdentificador(event.target.value)}
            autoComplete="off"
          />
        </label>
        {proprio ? (
          <p className="text-sm text-muted-foreground">O identificador desta linha é Retornou no caminhão.</p>
        ) : null}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" onClick={onCancelar}>Cancelar</Button>
          <Button type="button" variant="outline" onClick={() => onConfirmar("FUTURA", "")}>Troca futura</Button>
          <Button type="button" variant="outline" onClick={() => onConfirmar("SEM_IDENTIFICADOR", "")}>Sem identificador</Button>
          <Button type="button" disabled={identificador.trim().length === 0} onClick={() => onConfirmar("REALIZADA", identificador.trim())}>
            Confirmar troca
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
