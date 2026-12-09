import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { todayLocalIsoDate } from "@/utils/formatDate";
import type { CadastrarChegaramAMaisInput } from "../services/ibcEntradaPatioService";
import { ibcPlacaCadastro, type GrupoPlacaOpcao } from "../utils/ibcPlacaCadastro";
import CadastroIbcPlacaFields from "./CadastroIbcPlacaFields";

type Props = {
  idPrefix: string;
  grupos: readonly GrupoPlacaOpcao[];
  universalCorHex: string | null;
  submitting?: boolean;
  onSubmit: (payload: CadastrarChegaramAMaisInput) => Promise<void>;
};

export default function CadastroIbcChegaramAMais({
  idPrefix,
  grupos,
  universalCorHex,
  submitting = false,
  onSubmit,
}: Props) {
  const [dataLimite, setDataLimite] = useState("");
  const [homologado, setHomologado] = useState(true);
  const [grupoCodigo, setGrupoCodigo] = useState("");
  const minDate = todayLocalIsoDate();
  const isPastDate = Boolean(dataLimite && dataLimite < minDate);
  const placaPronta = ibcPlacaCadastro.aviso(homologado, grupoCodigo, grupos, universalCorHex) == null;
  const canSubmit = Boolean(dataLimite) && placaPronta && !isPastDate && !submitting;
  const dataLimiteId = `${idPrefix}-data-limite`;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    try {
      await onSubmit({ dataLimite, homologado, grupoCodigo: grupoCodigo || null });
      setDataLimite("");
      setHomologado(true);
      setGrupoCodigo("");
    } catch {
      // Erro de API: o hook avisa; a data limite permanece.
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mt-3 space-y-3">
      <CadastroIbcPlacaFields
        id={`${idPrefix}-grupo`}
        grupos={grupos}
        universalCorHex={universalCorHex}
        homologado={homologado}
        grupoCodigo={grupoCodigo}
        disabled={submitting}
        onHomologado={setHomologado}
        onGrupo={setGrupoCodigo}
      />
      <div className="space-y-1.5">
        <Label htmlFor={dataLimiteId} className="text-xs">
          Data limite de uso
        </Label>
        <Input
          id={dataLimiteId}
          type="date"
          name="dataLimite"
          value={dataLimite}
          min={minDate}
          onChange={(event) => setDataLimite(event.target.value)}
          disabled={submitting}
          required
          aria-invalid={isPastDate}
          className="sm:max-w-[12rem]"
        />
        {isPastDate ? (
          <p className="text-xs text-destructive">A data limite não pode ser anterior a hoje.</p>
        ) : null}
      </div>
      <Button type="submit" size="sm" disabled={!canSubmit}>
        {submitting ? "Cadastrando…" : "Cadastrar IBC"}
      </Button>
    </form>
  );
}
