import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatIsoDayMonthTimeLabel } from "@/utils/formatDate";
import IbcStationCard from "./IbcStationCard";
import { ibcCadastroLabels } from "../utils/ibcCadastroLabels";
import { entradaPatioOrigemLabel, entradaProntaParaConcluir } from "../utils/ibcEntradaPatio.utils";
import type { EntradaPatioFilaItem } from "../types/ibcEntradaPatio.types";

type Props = {
  item: EntradaPatioFilaItem;
  concluindo: boolean;
  operacao?: boolean;
  onInspecionar: (item: EntradaPatioFilaItem) => void;
  onConcluir: (item: EntradaPatioFilaItem) => void;
};

export default function EntradaPatioCard({
  item,
  concluindo,
  operacao = true,
  onInspecionar,
  onConcluir,
}: Props) {
  const pronta = entradaProntaParaConcluir(item);
  const motivo = item.motivoInaptidao ? ibcCadastroLabels.motivoInaptidao[item.motivoInaptidao] : null;

  return (
    <IbcStationCard
      station="entrada"
      title={item.identificador}
      meta={
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">{entradaPatioOrigemLabel[item.origem]}</Badge>
          {motivo ? <Badge variant="outline">{motivo}</Badge> : null}
          <span>Aberta em {formatIsoDayMonthTimeLabel(item.abertoEm)}</span>
        </div>
      }
      actions={
        operacao ? (
          <>
            <Button type="button" variant="outline" size="sm" onClick={() => onInspecionar(item)}>
              Inspecionar
            </Button>
            <Button type="button" size="sm" disabled={!pronta || concluindo} onClick={() => onConcluir(item)}>
              {concluindo ? "Concluindo…" : "Concluir entrada"}
            </Button>
          </>
        ) : undefined
      }
    >
      {item.checklists.length === 0 ? (
        <p className="text-muted-foreground">
          Vincule ao menos um checklist de Entrada no pátio no cadastro deste IBC antes de concluir.
        </p>
      ) : (
        <ul className="space-y-1">
          {item.checklists.map((checklist) => (
            <li key={checklist.checklistModeloId} className="flex items-center justify-between gap-3">
              <span className="text-foreground">{checklist.nome}</span>
              <span className={checklist.inspecionada ? "text-primary" : "text-muted-foreground"}>
                {checklist.inspecionada ? "Inspecionado" : "Pendente"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </IbcStationCard>
  );
}
