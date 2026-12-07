import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import IbcStationCard from "./IbcStationCard";
import { ibcEntradaPatioService } from "../services/ibcEntradaPatioService";
import { IBC_CARGAS_AGUARDANDO_ENTRADA_QUERY_KEY } from "../services/ibcRealtimeClient";
import type { StageTrocaEntradaDTO } from "../types/ibcExpedicao.types";
import { toError } from "../utils/toError";

type Props = {
  stage: StageTrocaEntradaDTO;
};

export default function StageTrocaCard({ stage }: Props) {
  const queryClient = useQueryClient();
  const [grupo, setGrupo] = useState("");
  const [universal, setUniversal] = useState(stage.origem === "CHEGARAM_A_MAIS" && !stage.identificadorFicou);
  const [homologado, setHomologado] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const titulo = stage.identificadorFicou ? `Stage · ficou ${stage.identificadorFicou}` : "Stage de troca";

  const cadastrar = async () => {
    setSalvando(true);
    setAviso(null);
    try {
      await ibcEntradaPatioService.cadastrarStage(stage.id, {
        homologado: universal ? false : homologado,
        ...(universal || grupo.trim().length === 0 ? {} : { grupoCodigo: grupo.trim() }),
      });
      await queryClient.invalidateQueries({ queryKey: IBC_CARGAS_AGUARDANDO_ENTRADA_QUERY_KEY });
    } catch (error) {
      setAviso(toError(error).message);
    } finally {
      setSalvando(false);
    }
  };

  return (
    <IbcStationCard
      station="entrada"
      title={titulo}
      meta={<span>Carga {stage.codCar}{stage.numPed ? ` · pedido ${stage.numPed}` : ""}{stage.cliente ? ` · ${stage.cliente}` : ""}</span>}
      actions={
        <Button type="button" size="sm" disabled={salvando} onClick={() => void cadastrar()}>
          {salvando ? "Cadastrando…" : "Cadastrar"}
        </Button>
      }
    >
      <p className="text-sm text-muted-foreground">A inspeção abre depois do cadastro. A dívida de quem ficou continua aberta.</p>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <label className="text-sm text-foreground">
          <span className="mb-1 block">Grupo</span>
          <input
            className="h-8 rounded-md border border-border bg-background px-2"
            value={grupo}
            disabled={universal}
            onChange={(event) => setGrupo(event.target.value)}
          />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={universal} onChange={(event) => setUniversal(event.target.checked)} />
          Container universal
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={homologado} disabled={universal} onChange={(event) => setHomologado(event.target.checked)} />
          Homologado
        </label>
      </div>
      {aviso ? <p className="mt-2 text-sm text-destructive">{aviso}</p> : null}
    </IbcStationCard>
  );
}
