import { FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type MotivosPerdaFormProps = {
  pending: boolean;
  onCreate: (nome: string) => Promise<void>;
};

export function MotivosPerdaForm({ pending, onCreate }: MotivosPerdaFormProps) {
  const [nome, setNome] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await onCreate(nome);
      setNome("");
    } catch {
      // A view já mostrou o erro.
    }
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <div className="flex-1 space-y-2">
        <Label htmlFor="motivo-perda-nome">Nome</Label>
        <Input
          id="motivo-perda-nome"
          value={nome}
          onChange={(event) => setNome(event.target.value)}
          placeholder="Ex.: Prazo"
          disabled={pending}
          required
        />
      </div>
      <Button type="submit" disabled={pending || nome.trim().length === 0}>
        Cadastrar
      </Button>
    </form>
  );
}
