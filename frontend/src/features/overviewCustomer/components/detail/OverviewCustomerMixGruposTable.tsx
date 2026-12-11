import { Fragment, useState } from "react";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type {
  OverviewCustomerMixDerivacao,
  OverviewCustomerMixGrupo,
} from "../../types/overviewCustomerMixGrupos.types";
import {
  formatOverviewCurrency,
  formatOverviewNumber,
  formatOverviewPercent,
} from "../../utils/overviewCustomerFormatters";
import { filterMixGruposBySearchTerm } from "../../utils/overviewCustomerMixGrupos.utils";
import { OverviewCustomerStateMessage } from "../OverviewCustomerStateMessage";

type OverviewCustomerMixGruposTableProps = {
  rows: OverviewCustomerMixGrupo[];
  searchTerm: string;
  // Group codes whose packagings start expanded. Defaults to none — the tree
  // opens fully collapsed (spec). WOR-105 drives search auto-expand through it.
  initiallyExpandedGroups?: string[];
};

export function OverviewCustomerMixGruposTable({
  rows,
  searchTerm,
  initiallyExpandedGroups = [],
}: OverviewCustomerMixGruposTableProps) {
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(
    () => new Set(initiallyExpandedGroups),
  );

  const filteredRows = filterMixGruposBySearchTerm(rows, searchTerm);
  // While a search is active every matched group auto-expands to reveal the
  // matched derivações; clearing the term returns to the manual expand state
  // (collapsed by default). Driving this from the term — not from persisted
  // state — is what makes "clear term → collapse again" fall out naturally.
  const isSearching = searchTerm.trim().length > 0;

  if (filteredRows.length === 0) {
    return (
      <OverviewCustomerStateMessage
        message={
          searchTerm.trim().length > 0
            ? "Nenhum grupo corresponde à busca."
            : "Nenhum grupo de produto disponível para este cliente."
        }
      />
    );
  }

  const toggleGroup = (groupCode: string) => {
    setExpandedGroups((current) => {
      const next = new Set(current);
      if (next.has(groupCode)) {
        next.delete(groupCode);
      } else {
        next.add(groupCode);
      }
      return next;
    });
  };

  return (
    <div className="overflow-x-auto">
      <Table className="[&_td]:py-2 [&_th]:py-2">
        <TableCaption className="sr-only">
          Mix por grupo de produto com quantidade, volume, faturamento, preço médio, margem e
          participação no faturamento do cliente. Cada grupo expande nas suas embalagens
          (derivações).
        </TableCaption>
        <TableHeader className="bg-muted/40">
          <TableRow>
            <TableHead>Grupo</TableHead>
            <TableHead className="text-right">Qtd.</TableHead>
            <TableHead className="text-right">Volume</TableHead>
            <TableHead className="text-right">Faturamento</TableHead>
            <TableHead className="text-right">Preço médio</TableHead>
            <TableHead className="text-right">Margem</TableHead>
            <TableHead className="text-right">Última compra</TableHead>
            <TableHead className="text-right">Mix</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {filteredRows.map((row) => {
            const hasDerivacoes = row.derivacoes.length > 0;
            const isExpanded = isSearching || expandedGroups.has(row.groupCode);
            const derivacoesId = `mix-grupo-derivacoes-${row.groupCode}`;

            return (
              <Fragment key={row.groupCode}>
                <TableRow data-group-code={row.groupCode}>
                  <TableCell>
                    <div className="flex items-start gap-2">
                      {hasDerivacoes ? (
                        <button
                          type="button"
                          onClick={() => toggleGroup(row.groupCode)}
                          aria-expanded={isExpanded}
                          aria-controls={derivacoesId}
                          aria-label={`${isExpanded ? "Recolher" : "Expandir"} embalagens do grupo ${row.groupName}`}
                          className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                        >
                          <span aria-hidden="true" className="text-xs">
                            {isExpanded ? "▾" : "▸"}
                          </span>
                        </button>
                      ) : (
                        <span aria-hidden="true" className="inline-block h-5 w-5 shrink-0" />
                      )}
                      <div>
                        <div className="font-medium">{row.groupName}</div>
                        <div className="text-xs text-muted-foreground">{row.groupCode}</div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatOverviewNumber(row.quantity)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatOverviewNumber(row.volume)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatOverviewCurrency(row.revenue)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatOverviewCurrency(row.averagePrice)}
                  </TableCell>
                  <TableCell className="text-right">
                    {formatOverviewPercent(row.marginPercentWeightedByRevenue)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{row.lastPurchaseAt}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex flex-col items-end gap-1.5">
                      <span className="tabular-nums text-sm">
                        {formatOverviewNumber(row.revenueShare)}%
                      </span>
                      <Progress value={row.revenueShare} className="h-1.5 w-20" />
                    </div>
                  </TableCell>
                </TableRow>
                {isExpanded
                  ? row.derivacoes.map((derivacao, index) => (
                      <DerivacaoRow
                        key={`${row.groupCode}-${derivacao.derivationCode}`}
                        rowId={index === 0 ? derivacoesId : undefined}
                        derivacao={derivacao}
                      />
                    ))
                  : null}
              </Fragment>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

function DerivacaoRow({
  rowId,
  derivacao,
}: {
  rowId?: string;
  derivacao: OverviewCustomerMixDerivacao;
}) {
  return (
    <TableRow
      id={rowId}
      data-derivation-code={derivacao.derivationCode}
      className="bg-muted/20"
    >
      <TableCell>
        <div className="pl-7 text-sm text-muted-foreground">
          Derivação {derivacao.derivationCode}
        </div>
      </TableCell>
      <TableCell className="text-right tabular-nums text-muted-foreground">
        {formatOverviewNumber(derivacao.quantity)}
      </TableCell>
      <TableCell className="text-right tabular-nums text-muted-foreground">
        {formatOverviewNumber(derivacao.volume)}
      </TableCell>
      <TableCell className="text-right tabular-nums text-muted-foreground">
        {formatOverviewCurrency(derivacao.revenue)}
      </TableCell>
      <TableCell className="text-right tabular-nums text-muted-foreground">
        {formatOverviewCurrency(derivacao.averagePrice)}
      </TableCell>
      <TableCell className="text-right text-muted-foreground">
        {formatOverviewPercent(derivacao.marginPercentWeightedByRevenue)}
      </TableCell>
      <TableCell className="text-right tabular-nums text-muted-foreground">
        {derivacao.lastPurchaseAt}
      </TableCell>
      <TableCell className="text-right">
        <div className="flex flex-col items-end gap-1.5">
          <span className="tabular-nums text-sm text-muted-foreground">
            {formatOverviewPercent(derivacao.revenueShareInGroup)}
          </span>
          <Progress value={derivacao.revenueShareInGroup} className="h-1.5 w-20" />
        </div>
      </TableCell>
    </TableRow>
  );
}
