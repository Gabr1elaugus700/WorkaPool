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
import type { OverviewCustomerMixGrupo } from "../../types/overviewCustomerMixGrupos.types";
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
};

export function OverviewCustomerMixGruposTable({
  rows,
  searchTerm,
}: OverviewCustomerMixGruposTableProps) {
  const filteredRows = filterMixGruposBySearchTerm(rows, searchTerm);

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

  return (
    <div className="overflow-x-auto">
      <Table className="[&_td]:py-2 [&_th]:py-2">
        <TableCaption className="sr-only">
          Mix por grupo de produto com quantidade, volume, faturamento, preço médio, margem e
          participação no faturamento do cliente.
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
          {filteredRows.map((row) => (
            <TableRow key={row.groupCode}>
              <TableCell>
                <div className="font-medium">{row.groupName}</div>
                <div className="text-xs text-muted-foreground">{row.groupCode}</div>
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
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
