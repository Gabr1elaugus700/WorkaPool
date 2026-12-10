import type { OverviewCustomerStoppedProduct } from "../../types/overviewCustomerStoppedProducts.types";
import { formatIsoDateLabel } from "@/utils/formatDate";
import {
  formatOverviewCurrency,
  formatOverviewNumber,
} from "../../utils/overviewCustomerFormatters";
import { OverviewCustomerSectionCard } from "../OverviewCustomerSectionCard";
import { OverviewCustomerStateMessage } from "../OverviewCustomerStateMessage";

type OverviewCustomerStoppedProductsOverviewCardProps = {
  products: OverviewCustomerStoppedProduct[];
  count: number;
};

/**
 * "Deixou de comprar" — first-fold table of SKUs the customer stopped buying,
 * ordered by historical revenue (biggest lost opportunity on top). Reads the
 * top entries already in the detail payload; the full list lives in the
 * "Produtos & Mix" tab.
 */
export function OverviewCustomerStoppedProductsOverviewCard({
  products,
  count,
}: OverviewCustomerStoppedProductsOverviewCardProps) {
  return (
    <OverviewCustomerSectionCard
      title="Deixou de comprar"
      description="SKUs comprados nos últimos 12m e parados há mais que o ciclo do próprio produto · ordenado por faturamento histórico · lista completa na aba Produtos & Mix"
    >
      {products.length === 0 ? (
        <OverviewCustomerStateMessage message="Nenhum produto parado para este cliente." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-muted text-left text-[0.65rem] uppercase tracking-wide text-muted-foreground">
                <th className="px-3 py-2 font-semibold">Produto</th>
                <th className="px-3 py-2 text-right font-semibold">
                  Faturamento histórico
                </th>
                <th className="px-3 py-2 text-right font-semibold">Ciclo do SKU</th>
                <th className="px-3 py-2 text-right font-semibold">Parado há</th>
                <th className="px-3 py-2 text-right font-semibold">Última compra</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr key={product.productCode} className="border-t border-border">
                  <td className="px-3 py-2">
                    <span className="font-medium text-foreground">
                      {product.productName}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {formatOverviewCurrency(product.faturamentoHistorico)}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">
                    {formatOverviewNumber(product.cicloSku)} d
                  </td>
                  <td className="px-3 py-2 text-right">
                    <span className="font-semibold tabular-nums text-destructive">
                      {formatOverviewNumber(product.diasParado)} d
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">
                    {formatIsoDateLabel(product.ultimaCompra)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {count > products.length ? (
            <p className="mt-3 text-xs text-muted-foreground">
              Mostrando os {products.length} de maior faturamento · {count} produtos
              parados no total.
            </p>
          ) : null}
        </div>
      )}
    </OverviewCustomerSectionCard>
  );
}
