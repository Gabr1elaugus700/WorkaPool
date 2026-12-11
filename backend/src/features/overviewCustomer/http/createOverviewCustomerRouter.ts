import { Router } from "express";
import { getPrismaClient } from "../../../config/prisma";
import { OverviewCustomerSyncRepository } from "../repositories/OverviewCustomerSyncRepository";
import { createOverviewCustomerDetailRoutes } from "./routes/overviewCustomerDetailRoutes";
import { createOverviewCustomerObservationRoutes } from "./routes/overviewCustomerObservationRoutes";
import { GetOverviewCustomerDetailUseCase } from "../useCases/GetOverviewCustomerDetailUseCase";
import { ListOverviewCustomersUseCase } from "../useCases/ListOverviewCustomersUseCase";
import { GetOverviewCustomerMonthlyEvolutionUseCase } from "../useCases/GetOverviewCustomerMonthlyEvolutionUseCase";
import { GetOverviewCustomerRecentCommercialMotionUseCase } from "../useCases/GetOverviewCustomerRecentCommercialMotionUseCase";
import { GetOverviewCustomerPurchasedProductsUseCase } from "../useCases/GetOverviewCustomerPurchasedProductsUseCase";
import { GetOverviewCustomerMixGruposUseCase } from "../useCases/GetOverviewCustomerMixGruposUseCase";
import { GetOverviewCustomerStoppedProductsUseCase } from "../useCases/GetOverviewCustomerStoppedProductsUseCase";
import { GetOverviewCustomerAbcGroupsUseCase } from "../useCases/GetOverviewCustomerAbcGroupsUseCase";
import { GetOverviewCustomerGroupAnaliseUseCase } from "../useCases/GetOverviewCustomerGroupAnaliseUseCase";
import { GetOverviewCustomerGroupGanhosUseCase } from "../useCases/GetOverviewCustomerGroupGanhosUseCase";
import { GetOverviewCustomerGroupQuotesUseCase } from "../useCases/GetOverviewCustomerGroupQuotesUseCase";
import { ListOverviewCustomerObservationsUseCase } from "../useCases/ListOverviewCustomerObservationsUseCase";
import { CreateOverviewCustomerObservationUseCase } from "../useCases/CreateOverviewCustomerObservationUseCase";
import { UpdateOverviewCustomerObservationUseCase } from "../useCases/UpdateOverviewCustomerObservationUseCase";
import { OverviewCustomerObservationRepository } from "../repositories/OverviewCustomerObservationRepository";
import { OverviewCustomerObservationAuthorRepository } from "../repositories/OverviewCustomerObservationAuthorRepository";
import { OverviewCustomerOrderLossRepository } from "../repositories/OverviewCustomerOrderLossRepository";
import { OverviewCustomerSellerNameRepository } from "../repositories/OverviewCustomerSellerNameRepository";
import { CachedOverviewCustomerGroupQuotesReader } from "../sync/CachedOverviewCustomerGroupQuotesReader";
import { OverviewCustomerGroupPerdidosSeniorQuery } from "../sync/OverviewCustomerGroupPerdidosSeniorQuery";
import { OverviewCustomerGroupQuotesSeniorQuery } from "../sync/OverviewCustomerGroupQuotesSeniorQuery";

export function createOverviewCustomerRouter(
  prisma = getPrismaClient(),
) {
  const store = new OverviewCustomerSyncRepository(prisma);
  const orderLoss = new OverviewCustomerOrderLossRepository(prisma);
  const groupQuotesReader = new CachedOverviewCustomerGroupQuotesReader(
    new OverviewCustomerGroupQuotesSeniorQuery(),
  );
  const observations = new OverviewCustomerObservationRepository(prisma);
  const observationAuthors = new OverviewCustomerObservationAuthorRepository(prisma);

  const router = Router();
  router.use(
    "/:clienteId/observations",
    createOverviewCustomerObservationRoutes({
      listObservations: new ListOverviewCustomerObservationsUseCase(
        store,
        observations,
        observationAuthors,
      ),
      createObservation: new CreateOverviewCustomerObservationUseCase(
        store,
        observations,
        observationAuthors,
      ),
      updateObservation: new UpdateOverviewCustomerObservationUseCase(
        store,
        observations,
        observationAuthors,
      ),
    }),
  );
  router.use(
    "/",
    createOverviewCustomerDetailRoutes({
      getDetail: new GetOverviewCustomerDetailUseCase(store),
      listCustomers: new ListOverviewCustomersUseCase(store),
      getMonthlyEvolution: new GetOverviewCustomerMonthlyEvolutionUseCase(store),
      getRecentCommercialMotion: new GetOverviewCustomerRecentCommercialMotionUseCase(
        store,
      ),
      getPurchasedProducts: new GetOverviewCustomerPurchasedProductsUseCase(store),
      getMixGrupos: new GetOverviewCustomerMixGruposUseCase(store),
      getStoppedProducts: new GetOverviewCustomerStoppedProductsUseCase(store),
      getAbcGroups: new GetOverviewCustomerAbcGroupsUseCase(store),
      getGroupGanhos: new GetOverviewCustomerGroupGanhosUseCase(store),
      getGroupAnalise: new GetOverviewCustomerGroupAnaliseUseCase(
        store,
        new OverviewCustomerGroupPerdidosSeniorQuery(),
        orderLoss,
      ),
      getGroupQuotes: new GetOverviewCustomerGroupQuotesUseCase(
        store,
        groupQuotesReader,
        orderLoss,
        new OverviewCustomerSellerNameRepository(prisma),
      ),
    }),
  );
  return router;
}
