import { useMemo, useState } from "react";
import { AlertCircle, PackagePlus, Truck, Undo2, Warehouse, type LucideIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type {
  ChegaramAMaisLinhaDTO,
  ClassificacaoTroca,
  ConciliacaoViagemDTO,
  DestinoConciliacao,
  PedidoConciliacaoDTO,
} from "../types/conciliacaoViagem.types";
import type { PlacaGrupoPaletaDTO } from "../types/ibcExpedicao.types";
import { conciliacaoVolta } from "../utils/conciliacaoVolta.utils";
import { ibcProdutoCompatibilidade } from "../utils/ibcProdutoCompatibilidade";
import ConciliacaoClienteBloco from "./ConciliacaoClienteBloco";
import IbcContainerChip from "./IbcContainerChip";
import TrocaClassificacaoDialog from "./TrocaClassificacaoDialog";

function QuantidadeViagem({
  status,
  icone: Icone,
  rotulo,
  valor,
  tom,
}: {
  status: string;
  icone: LucideIcon;
  rotulo: string;
  valor: number;
  tom: string;
}) {
  return (
    <div className="flex min-w-[12rem] flex-1 items-center gap-3 rounded-lg border border-border bg-background px-3 py-2.5">
      <span className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tom}`}>
        <Icone className="h-4 w-4" aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{status}</span>
        <span className="block text-sm text-foreground">{rotulo}</span>
      </span>
      <span className="ml-auto inline-flex h-8 min-w-8 items-center justify-center rounded-md border border-border px-2 text-sm font-medium tabular-nums text-foreground">
        {valor}
      </span>
    </div>
  );
}

type Props = {
  viagem: ConciliacaoViagemDTO;
  grupos: readonly PlacaGrupoPaletaDTO[];
  chegaramAMaisLinhas: readonly ChegaramAMaisLinhaDTO[];
  trocaAberta: { identificador: string } | null;
  aviso: string | null;
  salvando: boolean;
  fechada: boolean;
  marcados: number;
  total: number;
  podeFechar: boolean;
  divergencias: readonly PedidoConciliacaoDTO[];
  pedindoConfirmacao: boolean;
  onAlternarDestino: (alocacaoIbcId: string, destino: DestinoConciliacao, numPed: string | null) => void;
  onPedirTroca: (alocacaoIbcId: string, numPed: string, identificador: string) => void;
  onMarcarContainerNovo: (alocacaoIbcId: string, numPed: string) => void;
  onConfirmarTroca: (classificacao: ClassificacaoTroca, identificadorVoltou: string) => void;
  onCancelarTroca: () => void;
  onAdicionarExcedente: (identificador: string | null) => void;
  onRemoverExcedente: (indice: number) => void;
  onSalvar: () => void;
  onFechar: () => void;
  onConfirmarFechamento: () => void;
  onCancelarConfirmacao: () => void;
};

export default function CargaIbcFecharViagemEtapa({
  viagem,
  grupos,
  chegaramAMaisLinhas,
  trocaAberta,
  aviso,
  salvando,
  fechada,
  marcados,
  total,
  podeFechar,
  divergencias,
  pedindoConfirmacao,
  onAlternarDestino,
  onPedirTroca,
  onMarcarContainerNovo,
  onConfirmarTroca,
  onCancelarTroca,
  onAdicionarExcedente,
  onRemoverExcedente,
  onSalvar,
  onFechar,
  onConfirmarFechamento,
  onCancelarConfirmacao,
}: Props) {
  const [excedente, setExcedente] = useState("");
  const bloqueada = fechada || salvando || pedindoConfirmacao;
  const visao = useMemo(() => conciliacaoVolta.montarVisao(viagem, grupos), [viagem, grupos]);
  const voltaram = visao.retornaram.length;
  const ficaram = viagem.itens.filter((item) => item.destino === "FICOU").length;
  const extras = chegaramAMaisLinhas.length;
  const vieramNoCaminhao = voltaram + extras;

  return (
    <section aria-label="Fechar viagem">
      <p className="mb-4 max-w-[65ch] text-sm text-muted-foreground">
        {fechada
          ? "Esta viagem já foi fechada. A conciliação fica só para consulta."
          : `Aponte o destino de cada container por cliente e pedido. ${marcados} de ${total} IBCs com destino.`}
      </p>
      {aviso ? (
        <Alert className="mb-4" variant="destructive">
          <AlertCircle className="h-4 w-4" />
          {ibcProdutoCompatibilidade.ehIncompativel(aviso) ? (
            <AlertTitle>{ibcProdutoCompatibilidade.tituloIncompativel}</AlertTitle>
          ) : null}
          <AlertDescription>{aviso}</AlertDescription>
        </Alert>
      ) : null}
      <section aria-label="Retornou no caminhão" className="mb-6 rounded-lg border border-border bg-card p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-foreground text-background">
              <Truck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <div className="flex items-baseline gap-2">
                <h2 className="text-base font-semibold text-foreground">Retornou no caminhão</h2>
                <span className="text-sm tabular-nums text-muted-foreground">{vieramNoCaminhao}</span>
              </div>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Containers ou volumes que regressaram com o veículo após o descarregamento
              </p>
            </div>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <QuantidadeViagem status="Status 01" icone={Undo2} rotulo="Viajou e voltou" valor={voltaram} tom="bg-amber-100 text-amber-600" />
          <QuantidadeViagem status="Status 02" icone={Warehouse} rotulo="Viajou e ficou" valor={ficaram} tom="bg-sky-100 text-sky-600" />
          <div id="chegaram-a-mais-rotulo" className="flex min-w-[12rem] flex-1 items-center gap-3 rounded-lg border border-border bg-background px-3 py-2.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-violet-100 text-violet-600">
              <PackagePlus className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Excedente</span>
              <span className="block text-sm text-foreground">Chegaram a mais</span>
            </span>
            <span id="chegaram-a-mais" className="ml-auto inline-flex h-8 min-w-8 items-center justify-center rounded-md border border-border px-2 text-sm font-medium tabular-nums text-foreground" aria-live="polite">
              {extras}
            </span>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="excedente-identificador">Identificador do excedente</label>
          <input
            id="excedente-identificador"
            className="h-8 min-w-[12rem] flex-1 rounded-md border border-border bg-background px-2 text-sm"
            value={excedente}
            disabled={bloqueada}
            placeholder="Identificador"
            onChange={(event) => setExcedente(event.target.value)}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={bloqueada || excedente.trim().length === 0}
            aria-label="Adicionar excedente identificado"
            onClick={() => {
              onAdicionarExcedente(excedente.trim());
              setExcedente("");
            }}
          >
            Adicionar
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={bloqueada}
            aria-label="Adicionar excedente sem identificador"
            onClick={() => onAdicionarExcedente(null)}
          >
            Sem identificador
          </Button>
        </div>
        {chegaramAMaisLinhas.length === 0 ? null : (
          <ul className="mt-3 space-y-2">
            {chegaramAMaisLinhas.map((linha, indice) => (
              <li key={`${linha.identificador ?? "sem"}-${indice}`} className="flex items-center justify-between gap-2 rounded-md border border-border bg-background px-3 py-2 text-sm">
                <span>{linha.semIdentificador ? "Sem identificador" : linha.identificador}</span>
                {bloqueada ? null : (
                  <Button type="button" variant="outline" size="sm" aria-label={`Remover excedente ${indice + 1}`} onClick={() => onRemoverExcedente(indice)}>
                    Remover
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
        {visao.retornaram.length === 0 ? null : (
          <ul className="mt-3 flex flex-wrap gap-2">
            {visao.retornaram.map((item) => (
              <li key={item.alocacaoIbcId} className="inline-flex items-center gap-2 rounded-md border border-border bg-background p-1.5">
                <IbcContainerChip estado="estatico" container={conciliacaoVolta.chip(item)} />
                {bloqueada ? null : (
                  <Button type="button" variant="outline" size="sm" aria-label={`Desmarcar retorno de ${item.identificador}`} onClick={() => onAlternarDestino(item.alocacaoIbcId, "RETORNOU", null)}>
                    Desmarcar
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
      <div className="flex flex-col gap-4">
        {visao.clientes.map((bloco) => (
          <ConciliacaoClienteBloco key={bloco.chaveCliente} bloco={bloco} disabled={bloqueada} onAlternarDestino={onAlternarDestino} onPedirTroca={onPedirTroca} onMarcarContainerNovo={onMarcarContainerNovo} />
        ))}
      </div>
      {fechada ? null : pedindoConfirmacao ? (
        <div className="mt-6 border-t border-border pt-4" aria-live="polite">
          <p className="max-w-[65ch] text-sm text-foreground">
            Estes pedidos não fecham o esperado. Confirme para fechar a viagem.
          </p>
          <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
            {divergencias.map((pedido) => (
              <li key={pedido.numPed}>
                Pedido {pedido.numPed} · {pedido.cliente} — {pedido.quantidadeApontada} de {pedido.quantidadeEsperada}
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
            <Button type="button" variant="outline" disabled={salvando} onClick={onCancelarConfirmacao}>
              Voltar
            </Button>
            <Button type="button" disabled={salvando} onClick={onConfirmarFechamento}>
              Confirmar e fechar
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-6 flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
          <Button type="button" variant="outline" disabled={salvando} onClick={onSalvar}>
            Salvar andamento
          </Button>
          <Button type="button" disabled={!podeFechar} onClick={onFechar}>
            Fechar viagem
          </Button>
        </div>
      )}
      {trocaAberta ? (
        <TrocaClassificacaoDialog
          identificadorLinha={trocaAberta.identificador}
          onConfirmar={onConfirmarTroca}
          onCancelar={onCancelarTroca}
        />
      ) : null}
    </section>
  );
}
