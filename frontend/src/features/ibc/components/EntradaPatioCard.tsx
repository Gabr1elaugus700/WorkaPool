import { useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatIsoDayMonthTimeLabel } from "@/utils/formatDate";
import IbcStationCard from "./IbcStationCard";
import { ibcCadastroLabels } from "../utils/ibcCadastroLabels";
import { entradaPatioOrigemLabel, entradaProntaParaConcluir } from "../utils/ibcEntradaPatio.utils";
import type { EntradaPatioFilaItem } from "../types/ibcEntradaPatio.types";

function listaChecklistsEntrada(checklists: EntradaPatioFilaItem["checklists"]) {
  if (checklists.length === 0) return null;
  return (
    <ul className="space-y-1">
      {checklists.map((checklist) => (
        <li key={checklist.checklistModeloId} className="flex items-center justify-between gap-3">
          <span className="text-foreground">{checklist.nome}</span>
          <span className={checklist.inspecionada ? "text-primary" : "text-muted-foreground"}>
            {checklist.inspecionada ? "Inspecionado" : "Pendente"}
          </span>
        </li>
      ))}
    </ul>
  );
}

function checklistEntradaSelecionado(item: EntradaPatioFilaItem): string {
  if (item.escolha === "substituir") {
    const vinculado = item.checklists.length === 1 ? item.checklists[0] : undefined;
    return vinculado?.checklistModeloId ?? "";
  }
  if (item.escolha !== "vincular" || item.sugestaoChecklistModeloId == null) return "";
  const sugestao = item.sugestaoChecklistModeloId;
  return item.opcoesChecklist.some((opcao) => opcao.checklistModeloId === sugestao) ? sugestao : "";
}

type Props = {
  item: EntradaPatioFilaItem;
  concluindo: boolean;
  operacao?: boolean;
  vinculando?: boolean;
  onInspecionar: (item: EntradaPatioFilaItem) => void;
  onConcluir: (item: EntradaPatioFilaItem) => void;
  onVincular?: (checklistModeloId: string) => void;
};

export default function EntradaPatioCard({
  item,
  concluindo,
  operacao = true,
  vinculando = false,
  onInspecionar,
  onConcluir,
  onVincular,
}: Props) {
  const pronta = entradaProntaParaConcluir(item);
  const motivo = item.motivoInaptidao ? ibcCadastroLabels.motivoInaptidao[item.motivoInaptidao] : null;
  const mostraSeletor = operacao && (item.escolha === "vincular" || item.escolha === "substituir");
  const lista = listaChecklistsEntrada(item.checklists);
  const [escolhido, setEscolhido] = useState(checklistEntradaSelecionado(item));
  const seletorId = `checklist-entrada-${item.id}`;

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
      {mostraSeletor ? (
        <div className="space-y-3">
          {item.opcoesChecklist.length === 0 ? (
            <p className="text-muted-foreground">
              Não há checklist ativo com o momento Entrada no pátio.{" "}
              <Link to="/gestao-ibc/checklists" className="text-foreground underline">
                Cadastre o checklist na gestão de checklists
              </Link>
              .
            </p>
          ) : (
            <div className="space-y-2">
              <label htmlFor={seletorId} className="text-sm text-foreground">
                Checklist de entrada
              </label>
              <select
                id={seletorId}
                className="block w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm"
                value={escolhido}
                onChange={(event) => setEscolhido(event.target.value)}
              >
                <option value="">Selecione o checklist</option>
                {item.opcoesChecklist.map((opcao) => (
                  <option key={opcao.checklistModeloId} value={opcao.checklistModeloId}>
                    {opcao.nome}
                  </option>
                ))}
              </select>
              <Button
                type="button"
                size="sm"
                disabled={escolhido === "" || vinculando}
                onClick={() => {
                  if (escolhido !== "") onVincular?.(escolhido);
                }}
              >
                {vinculando ? "Vinculando…" : "Vincular"}
              </Button>
            </div>
          )}
          {item.escolha === "substituir" ? lista : null}
        </div>
      ) : lista === null ? (
        <p className="text-muted-foreground">
          Vincule ao menos um checklist de Entrada no pátio no cadastro deste IBC antes de concluir.
        </p>
      ) : (
        lista
      )}
    </IbcStationCard>
  );
}
