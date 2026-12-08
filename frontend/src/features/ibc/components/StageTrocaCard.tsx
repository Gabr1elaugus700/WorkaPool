import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Building2, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useIbcProdutoConfig } from "../hooks/useIbcProdutoConfig";
import { ibcEntradaPatioService } from "../services/ibcEntradaPatioService";
import { IBC_CARGAS_AGUARDANDO_ENTRADA_QUERY_KEY } from "../services/ibcRealtimeClient";
import type { StageTrocaEntradaDTO } from "../types/ibcExpedicao.types";
import { ibcPlacaCadastro } from "../utils/ibcPlacaCadastro";
import { stageTrocaPlaca } from "../utils/stageTrocaPlaca";
import { toError } from "../utils/toError";
import CadastroIbcPlacaFields from "./CadastroIbcPlacaFields";
import IbcStationCard from "./IbcStationCard";
import StageTrocaSugestoes from "./StageTrocaSugestoes";

type Props = {
  stage: StageTrocaEntradaDTO;
};

function temClienteNoStage(stage: StageTrocaEntradaDTO): boolean {
  return Boolean(stage.cliente?.trim() || stage.codCli?.trim());
}

export default function StageTrocaCard({ stage }: Props) {
  const queryClient = useQueryClient();
  const configQuery = useIbcProdutoConfig(true);
  const sugestoes = stage.sugestoes ?? [];
  const [placa, setPlaca] = useState(() => stageTrocaPlaca.inicial(sugestoes));
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const grupos = ibcPlacaCadastro.grupos(configQuery.query.data);
  const universalCorHex = ibcPlacaCadastro.universalCor(configQuery.query.data);
  const placaPronta =
    ibcPlacaCadastro.aviso(placa.homologado, placa.grupoCodigo, grupos, universalCorHex) == null;
  const titulo = stage.identificadorFicou ? `Stage · ficou ${stage.identificadorFicou}` : "Stage de troca";

  const cadastrar = async () => {
    if (!placaPronta || salvando) return;
    const grupoCodigo = placa.grupoCodigo.trim();
    setSalvando(true);
    setAviso(null);
    try {
      await ibcEntradaPatioService.cadastrarStage(stage.id, {
        homologado: grupoCodigo.length === 0 ? false : placa.homologado,
        ...(grupoCodigo.length === 0 ? {} : { grupoCodigo }),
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
      meta={
        <div className="flex flex-col gap-1">
          {stage.numPed ? (
            <p className="flex items-center gap-1.5 text-base font-semibold text-foreground">
              <FileText aria-hidden className="h-4 w-4 shrink-0" />
              Pedido {stage.numPed}
            </p>
          ) : null}
          {stage.cliente ? (
            <p className="flex items-center gap-1.5 text-base font-semibold text-foreground">
              <Building2 aria-hidden className="h-4 w-4 shrink-0" />
              {stage.cliente}
            </p>
          ) : null}
          <p>Carga {stage.codCar}</p>
        </div>
      }
      actions={
        <Button type="button" size="sm" disabled={salvando || !placaPronta} onClick={() => void cadastrar()}>
          {salvando ? "Cadastrando…" : "Cadastrar"}
        </Button>
      }
    >
      <p className="text-sm text-muted-foreground">
        A inspeção abre depois do cadastro. A dívida de quem ficou continua aberta.
      </p>
      <div className="mt-3 space-y-3">
        <StageTrocaSugestoes
          sugestoes={sugestoes}
          temCliente={temClienteNoStage(stage)}
          onSelecionar={(sugestao) => setPlaca(stageTrocaPlaca.daSugestao(sugestao))}
        />
        <CadastroIbcPlacaFields
          id={`stage-placa-${stage.id}`}
          grupos={grupos}
          universalCorHex={universalCorHex}
          homologado={placa.homologado}
          grupoCodigo={placa.grupoCodigo}
          disabled={salvando}
          onHomologado={(homologado) => setPlaca((atual) => ({ ...atual, homologado }))}
          onGrupo={(grupoCodigo) => setPlaca((atual) => ({ ...atual, grupoCodigo }))}
        />
      </div>
      {aviso ? <p className="mt-2 text-sm text-destructive">{aviso}</p> : null}
    </IbcStationCard>
  );
}
