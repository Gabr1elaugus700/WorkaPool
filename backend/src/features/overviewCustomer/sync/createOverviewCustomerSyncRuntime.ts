import { getPrismaClient } from "../../../config/prisma";
import { OverviewCustomerSyncRepository } from "../repositories/OverviewCustomerSyncRepository";
import { OverviewCustomerSyncPipeline } from "./OverviewCustomerSyncPipeline";
import { createOverviewCustomerSyncSteps } from "./createOverviewCustomerSyncSteps";
import { fetchProdutoGrupoMap } from "./fetchProdutoGrupoMap";

export function createOverviewCustomerSyncRuntime(
  prisma = getPrismaClient(),
): {
  store: OverviewCustomerSyncRepository;
  pipeline: OverviewCustomerSyncPipeline;
} {
  const store = new OverviewCustomerSyncRepository(prisma);
  const pipeline = new OverviewCustomerSyncPipeline(
    store,
    createOverviewCustomerSyncSteps(
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      {
        fetchAll: () => fetchProdutoGrupoMap(prisma),
      },
      // tendencia12mQuery: defaults to its own 24-month monthly-revenue query.
      undefined,
      // stoppedProductsQuery: defaults to its own purchased-products query.
      undefined,
      // relevancia-carteira: cross-customer ABC/Pareto; uses its default Senior
      // query (reads sqlPool directly, needs no prisma).
      undefined,
    ),
  );

  return { store, pipeline };
}
