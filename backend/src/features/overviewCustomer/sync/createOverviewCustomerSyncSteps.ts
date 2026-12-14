import type { SeniorStepExecutor } from "./ports";
import { materializeOverviewCustomerIdentity } from "./materializeOverviewCustomerIdentity";
import { OverviewCustomerIdentitySeniorQuery } from "./OverviewCustomerIdentitySeniorQuery";
import { materializeOverviewCustomerCommercialSummary } from "./materializeOverviewCustomerCommercialSummary";
import { OverviewCustomerCommercialSummarySeniorQuery } from "./OverviewCustomerCommercialSummarySeniorQuery";
import { materializeOverviewCustomerMonthlyEvolution } from "./materializeOverviewCustomerMonthlyEvolution";
import { OverviewCustomerMonthlyEvolutionSeniorQuery } from "./OverviewCustomerMonthlyEvolutionSeniorQuery";
import { materializeOverviewCustomerPurchasedProducts } from "./materializeOverviewCustomerPurchasedProducts";
import { OverviewCustomerPurchasedProductsSeniorQuery } from "./OverviewCustomerPurchasedProductsSeniorQuery";
import { materializeOverviewCustomerRecentCommercialMotion } from "./materializeOverviewCustomerRecentCommercialMotion";
import { OverviewCustomerRecentCommercialMotionSeniorQuery } from "./OverviewCustomerRecentCommercialMotionSeniorQuery";
import { materializeOverviewCustomerWinsByGroup } from "./materializeOverviewCustomerWinsByGroup";
import type { OverviewCustomerProdutoGrupoMapRow } from "./materializeOverviewCustomerWinsByGroup";
import { OverviewCustomerWinsByGroupSeniorQuery } from "./OverviewCustomerWinsByGroupSeniorQuery";
import { materializeOverviewCustomerTendencia } from "./materializeOverviewCustomerTendencia";
import { materializeOverviewCustomerStoppedProducts } from "./materializeOverviewCustomerStoppedProducts";
import { materializeOverviewCustomerRelevancia } from "./materializeOverviewCustomerRelevancia";
import { OverviewCustomerRelevanciaSeniorQuery } from "./OverviewCustomerRelevanciaSeniorQuery";
import { materializeOverviewCustomerStatus } from "./materializeOverviewCustomerStatus";
import { materializeOverviewCustomerMixGrupos } from "./materializeOverviewCustomerMixGrupos";
import { OverviewCustomerMixGruposSeniorQuery } from "./OverviewCustomerMixGruposSeniorQuery";

const STEP_NAMES = [
  "dados-gerais-cliente",
  "resumo-comercial",
  "evolucao-mensal",
  "produtos-comprados",
  "ganhos-por-grupo",
  "ultimo-pedido-cliente",
  "tendencia-12m",
  "produtos-parados",
  "relevancia-carteira",
  "status-cliente",
  "mix-grupos",
] as const;

export type ProdutoGrupoMapReader = {
  fetchAll: () => Promise<OverviewCustomerProdutoGrupoMapRow[]>;
};

export function createOverviewCustomerSyncSteps(
  identityQuery: Pick<OverviewCustomerIdentitySeniorQuery, "fetchSeed"> =
    new OverviewCustomerIdentitySeniorQuery(),
  commercialSummaryQuery: Pick<
    OverviewCustomerCommercialSummarySeniorQuery,
    "fetchSeed"
  > = new OverviewCustomerCommercialSummarySeniorQuery(),
  monthlyEvolutionQuery: Pick<OverviewCustomerMonthlyEvolutionSeniorQuery, "fetchSeed"> =
    new OverviewCustomerMonthlyEvolutionSeniorQuery(),
  purchasedProductsQuery: Pick<OverviewCustomerPurchasedProductsSeniorQuery, "fetchSeed"> =
    new OverviewCustomerPurchasedProductsSeniorQuery(),
  recentCommercialMotionQuery: Pick<
    OverviewCustomerRecentCommercialMotionSeniorQuery,
    "fetchSeed"
  > = new OverviewCustomerRecentCommercialMotionSeniorQuery(),
  winsByGroupQuery: Pick<OverviewCustomerWinsByGroupSeniorQuery, "fetchSeed"> =
    new OverviewCustomerWinsByGroupSeniorQuery(),
  produtoGrupoMapReader: ProdutoGrupoMapReader = {
    fetchAll: async () => {
      throw new Error("produtoGrupoMapReader is required for ganhos-por-grupo");
    },
  },
  tendencia12mQuery: Pick<OverviewCustomerMonthlyEvolutionSeniorQuery, "fetchSeed"> =
    new OverviewCustomerMonthlyEvolutionSeniorQuery(),
  stoppedProductsQuery: Pick<OverviewCustomerPurchasedProductsSeniorQuery, "fetchSeed"> =
    new OverviewCustomerPurchasedProductsSeniorQuery(),
  relevanciaQuery: Pick<OverviewCustomerRelevanciaSeniorQuery, "fetchSeed"> =
    new OverviewCustomerRelevanciaSeniorQuery(),
  // status-cliente reuses the tendência (monthly-revenue) and recência
  // (commercial-summary) materializers; steps are independent, so it fetches
  // its own seeds through its own query doubles.
  statusMonthlyQuery: Pick<OverviewCustomerMonthlyEvolutionSeniorQuery, "fetchSeed"> =
    new OverviewCustomerMonthlyEvolutionSeniorQuery(),
  statusSummaryQuery: Pick<
    OverviewCustomerCommercialSummarySeniorQuery,
    "fetchSeed"
  > = new OverviewCustomerCommercialSummarySeniorQuery(),
  // mix-grupos: group comes from the Senior LEFT JOIN on grppro (not the mirror),
  // so this query reads sqlPool directly and needs no prisma injection.
  mixGruposQuery: Pick<OverviewCustomerMixGruposSeniorQuery, "fetchSeed"> =
    new OverviewCustomerMixGruposSeniorQuery(),
): SeniorStepExecutor[] {
  const identityStep: SeniorStepExecutor = {
    name: STEP_NAMES[0],
    execute: async () => {
      const seed = await identityQuery.fetchSeed();
      const snapshot = materializeOverviewCustomerIdentity(seed);

      return {
        customers: snapshot.customers,
        metadata: {
          customerCount: Object.keys(snapshot.customers).length,
          generatedAt: new Date().toISOString(),
        },
      };
    },
  };

  const summaryStep: SeniorStepExecutor = {
    name: STEP_NAMES[1],
    execute: async () => {
      const seed = await commercialSummaryQuery.fetchSeed();
      const snapshot = materializeOverviewCustomerCommercialSummary(seed);

      return {
        customers: snapshot.customers,
        metadata: {
          customerCount: Object.keys(snapshot.customers).length,
          generatedAt: new Date().toISOString(),
        },
      };
    },
  };

  const monthlyEvolutionStep: SeniorStepExecutor = {
    name: STEP_NAMES[2],
    execute: async () => {
      const seed = await monthlyEvolutionQuery.fetchSeed();
      const snapshot = materializeOverviewCustomerMonthlyEvolution(seed);

      return {
        customers: snapshot.customers,
        metadata: {
          customerCount: Object.keys(snapshot.customers).length,
          generatedAt: new Date().toISOString(),
        },
      };
    },
  };

  const purchasedProductsStep: SeniorStepExecutor = {
    name: STEP_NAMES[3],
    execute: async () => {
      const seed = await purchasedProductsQuery.fetchSeed();
      const snapshot = materializeOverviewCustomerPurchasedProducts(seed);

      return {
        customers: snapshot.customers,
        metadata: {
          customerCount: Object.keys(snapshot.customers).length,
          generatedAt: new Date().toISOString(),
        },
      };
    },
  };

  const winsByGroupStep: SeniorStepExecutor = {
    name: STEP_NAMES[4],
    execute: async () => {
      const [seniorSeed, grupoMap] = await Promise.all([
        winsByGroupQuery.fetchSeed(),
        produtoGrupoMapReader.fetchAll(),
      ]);
      const snapshot = materializeOverviewCustomerWinsByGroup({
        lines: seniorSeed.lines,
        grupoMap,
      });

      return {
        customers: snapshot.customers,
        metadata: {
          customerCount: Object.keys(snapshot.customers).length,
          generatedAt: new Date().toISOString(),
        },
      };
    },
  };

  const recentCommercialMotionStep: SeniorStepExecutor = {
    name: STEP_NAMES[5],
    execute: async () => {
      const seed = await recentCommercialMotionQuery.fetchSeed();
      const snapshot = materializeOverviewCustomerRecentCommercialMotion(seed);

      return {
        customers: snapshot.customers,
        metadata: {
          customerCount: Object.keys(snapshot.customers).length,
          generatedAt: new Date().toISOString(),
        },
      };
    },
  };

  const tendencia12mStep: SeniorStepExecutor = {
    name: STEP_NAMES[6],
    execute: async () => {
      const seed = await tendencia12mQuery.fetchSeed();
      const snapshot = materializeOverviewCustomerTendencia(seed);

      return {
        customers: snapshot.customers,
        metadata: {
          customerCount: Object.keys(snapshot.customers).length,
          generatedAt: new Date().toISOString(),
        },
      };
    },
  };

  const stoppedProductsStep: SeniorStepExecutor = {
    name: STEP_NAMES[7],
    execute: async () => {
      const seed = await stoppedProductsQuery.fetchSeed();
      const snapshot = materializeOverviewCustomerStoppedProducts(seed);

      return {
        customers: snapshot.customers,
        metadata: {
          customerCount: Object.keys(snapshot.customers).length,
          generatedAt: new Date().toISOString(),
        },
      };
    },
  };

  const relevanciaStep: SeniorStepExecutor = {
    name: STEP_NAMES[8],
    execute: async () => {
      const seed = await relevanciaQuery.fetchSeed();
      const snapshot = materializeOverviewCustomerRelevancia(seed);

      return {
        customers: snapshot.customers,
        metadata: {
          customerCount: Object.keys(snapshot.customers).length,
          generatedAt: new Date().toISOString(),
        },
      };
    },
  };

  const statusStep: SeniorStepExecutor = {
    name: STEP_NAMES[9],
    execute: async () => {
      const [monthlySeed, summarySeed] = await Promise.all([
        statusMonthlyQuery.fetchSeed(),
        statusSummaryQuery.fetchSeed(),
      ]);
      const tendencia = materializeOverviewCustomerTendencia(monthlySeed);
      const commercialSummary = materializeOverviewCustomerCommercialSummary(summarySeed);
      const snapshot = materializeOverviewCustomerStatus({ tendencia, commercialSummary });

      return {
        customers: snapshot.customers,
        metadata: {
          customerCount: Object.keys(snapshot.customers).length,
          generatedAt: new Date().toISOString(),
        },
      };
    },
  };

  const mixGruposStep: SeniorStepExecutor = {
    name: STEP_NAMES[10],
    execute: async () => {
      const seed = await mixGruposQuery.fetchSeed();
      const snapshot = materializeOverviewCustomerMixGrupos({ lines: seed.lines });

      return {
        customers: snapshot.customers,
        metadata: {
          customerCount: Object.keys(snapshot.customers).length,
          generatedAt: new Date().toISOString(),
        },
      };
    },
  };

  return [
    identityStep,
    summaryStep,
    monthlyEvolutionStep,
    purchasedProductsStep,
    winsByGroupStep,
    recentCommercialMotionStep,
    tendencia12mStep,
    stoppedProductsStep,
    relevanciaStep,
    statusStep,
    mixGruposStep,
  ];
}
