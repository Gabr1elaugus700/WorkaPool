import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { OverviewCustomerStoppedProduct } from "../../types/overviewCustomerStoppedProducts.types";
import {
  formatOverviewCurrency,
  formatOverviewNumber,
} from "../../utils/overviewCustomerFormatters";
import { OverviewCustomerStateMessage } from "../OverviewCustomerStateMessage";

type OverviewCustomerStoppedProductsTableProps = {
  rows: OverviewCustomerStoppedProduct[];
};

function formatDays(value: number): string {
  return `${formatOverviewNumber(value)} dias`;
}

export function OverviewCustomerStoppedProductsTable({
  rows,
}: OverviewCustomerStoppedProductsTableProps) {
  if (rows.length === 0) {
    return (
      <OverviewCustomerStateMessage message="Nenhum produto parado para este cliente." />
    );
  }

  return (
    <div className="overflow-x-auto">
      <Table className="[&_td]:py-2 [&_th]:py-2">
        <TableCaption className="sr-only">
          Produtos que o cliente deixou de comprar, com faturamento histórico, ciclo do SKU, última compra e tempo parado.
        </TableCaption>
        <TableHeader className="bg-muted/40">
          <TableRow>
            <TableHead>Produto</TableHead>
            <TableHead className="text-right">Faturamento histórico</TableHead>
            <TableHead className="text-right">Ciclo do SKU</TableHead>
            <TableHead className="text-right">Última compra</TableHead>
            <TableHead className="text-right">Tempo parado</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={`${row.productCode}-${row.productName}`}>
              <TableCell>
                <div className="font-medium">{row.productName}</div>
                <div className="text-xs text-muted-foreground">{row.productCode}</div>
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatOverviewCurrency(row.faturamentoHistorico)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatDays(row.cicloSku)}
              </TableCell>
              <TableCell className="text-right tabular-nums">{row.ultimaCompra}</TableCell>
              <TableCell className="text-right tabular-nums font-medium text-warning">
                {formatDays(row.diasParado)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
