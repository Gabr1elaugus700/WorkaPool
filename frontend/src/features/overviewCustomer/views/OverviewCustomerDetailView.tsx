import DefaultLayout from "@/layout/DefaultLayout";
import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { OverviewCustomerAccessDeniedState } from "../components/OverviewCustomerAccessDeniedState";
import { useAuth } from "@/auth/AuthContext";
import { OverviewCustomerDetailHero } from "../components/detail/OverviewCustomerDetailHero";
import { OverviewCustomerObservationModal } from "../components/detail/observations/OverviewCustomerObservationModal";
import { OverviewCustomerDetailOverviewPanel } from "../components/detail/OverviewCustomerDetailOverviewPanel";
import { OverviewCustomerDetailPageHeader } from "../components/detail/OverviewCustomerDetailPageHeader";
import { OverviewCustomerDetailSyncFooter } from "../components/detail/OverviewCustomerDetailSyncFooter";
import { OverviewCustomerDetailTabs } from "../components/detail/OverviewCustomerDetailTabs";
import type { OverviewCustomerDetailTabId } from "../components/detail/overviewCustomerDetailTabs.constants";
import { OVERVIEW_CUSTOMER_DETAIL_TABS } from "../components/detail/overviewCustomerDetailTabs.constants";
import { OverviewCustomerMonthlyEvolutionChart } from "../components/detail/OverviewCustomerMonthlyEvolutionChart";
import { OverviewCustomerMonthlyEvolutionSection } from "../components/OverviewCustomerMonthlyEvolutionSection";
import { OverviewCustomerDetailFirstPaintSkeleton } from "../components/detail/OverviewCustomerDetailFirstPaintSkeleton";
import { OverviewCustomerDetailMotionPanel } from "../components/detail/OverviewCustomerDetailMotionPanel";
import { OverviewCustomerDetailProductsPanel } from "../components/detail/OverviewCustomerDetailProductsPanel";
import { OverviewCustomerSellerSummary } from "../components/detail/OverviewCustomerSellerSummary";
import { OverviewCustomerSectionCard } from "../components/OverviewCustomerSectionCard";
import { OverviewCustomerStateMessage } from "../components/OverviewCustomerStateMessage";
import { useOverviewCustomerDetail } from "../hooks/useOverviewCustomerDetail";
import { useOverviewCustomerMonthlyEvolution } from "../hooks/useOverviewCustomerMonthlyEvolution";
import { useOverviewCustomerPurchasedProducts } from "../hooks/useOverviewCustomerPurchasedProducts";
import { useOverviewCustomerMixGrupos } from "../hooks/useOverviewCustomerMixGrupos";
import { useOverviewCustomerStoppedProducts } from "../hooks/useOverviewCustomerStoppedProducts";
import { useOverviewCustomerRecentCommercialMotion } from "../hooks/useOverviewCustomerRecentCommercialMotion";
import {
  shouldFetchMixGrupos,
  shouldFetchMonthlyEvolution,
  shouldFetchPurchasedProducts,
  shouldFetchRecentCommercialMotion,
  shouldFetchStoppedProducts,
} from "../utils/overviewCustomerDetailFetch.utils";
import { CRM_PORTFOLIO_PATH } from "../utils/overviewCustomerRoutes.utils";

function parseCustomerCode(raw: string | undefined): number | null {
  if (!raw) {
    return null;
  }
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return null;
  }
  return parsed;
}

export function OverviewCustomerDetailView() {
  const params = useParams<{ clienteId: string }>();
  const [activeTab, setActiveTab] = useState<OverviewCustomerDetailTabId>(
    OVERVIEW_CUSTOMER_DETAIL_TABS.overview.id,
  );
  const [observationsOpen, setObservationsOpen] = useState(false);
  const { user } = useAuth();
  const customerCode = useMemo(
    () => parseCustomerCode(params.clienteId),
    [params.clienteId],
  );
  const detailQuery = useOverviewCustomerDetail(customerCode);
  const monthlyQuery = useOverviewCustomerMonthlyEvolution(
    customerCode,
    shouldFetchMonthlyEvolution(activeTab),
  );
  const purchasedProductsQuery = useOverviewCustomerPurchasedProducts(
    customerCode,
    shouldFetchPurchasedProducts(activeTab),
  );
  const mixGruposQuery = useOverviewCustomerMixGrupos(
    customerCode,
    shouldFetchMixGrupos(activeTab),
  );
  const stoppedProductsQuery = useOverviewCustomerStoppedProducts(
    customerCode,
    shouldFetchStoppedProducts(activeTab),
  );
  const recentCommercialMotionQuery = useOverviewCustomerRecentCommercialMotion(
    customerCode,
    shouldFetchRecentCommercialMotion(activeTab),
  );

  if (customerCode == null) {
    return (
      <DefaultLayout>
        <OverviewCustomerSectionCard title="Detalhes do cliente" className="max-w-2xl">
          <OverviewCustomerStateMessage
            message="Código do cliente inválido para abrir os detalhes."
            tone="destructive"
          />
        </OverviewCustomerSectionCard>
      </DefaultLayout>
    );
  }

  if (detailQuery.isLoading) {
    return (
      <DefaultLayout>
        <OverviewCustomerDetailFirstPaintSkeleton />
      </DefaultLayout>
    );
  }

  if (detailQuery.isError) {
    const message =
      detailQuery.error instanceof Error ? detailQuery.error.message : "";

    if (message.includes("Acesso negado")) {
      return (
        <DefaultLayout>
          <OverviewCustomerAccessDeniedState />
        </DefaultLayout>
      );
    }

    if (message.includes("not found")) {
      return (
        <DefaultLayout>
          <OverviewCustomerSectionCard
            title="Cliente não encontrado"
            description="Este cliente ainda não foi sincronizado no Overview."
            className="max-w-2xl"
          >
            <Link to={CRM_PORTFOLIO_PATH} className="text-sm text-primary underline">
              Voltar para a lista de clientes
            </Link>
          </OverviewCustomerSectionCard>
        </DefaultLayout>
      );
    }

    return (
      <DefaultLayout>
        <OverviewCustomerSectionCard title="Detalhes do cliente" className="max-w-2xl">
          <OverviewCustomerStateMessage
            message="Não foi possível carregar os dados do cliente. Tente novamente."
            tone="destructive"
          />
        </OverviewCustomerSectionCard>
      </DefaultLayout>
    );
  }

  const detail = detailQuery.data;
  if (!detail) {
    return (
      <DefaultLayout>
        <OverviewCustomerSectionCard title="Detalhes do cliente" className="max-w-2xl">
          <OverviewCustomerStateMessage
            message="Não foi possível carregar os dados do cliente. Tente novamente."
            tone="destructive"
          />
        </OverviewCustomerSectionCard>
      </DefaultLayout>
    );
  }

  const monthlyRows = monthlyQuery.data?.monthly ?? [];
  const products = purchasedProductsQuery.data?.products ?? [];
  const mixGrupos = mixGruposQuery.data?.groups ?? [];
  const stoppedProducts = stoppedProductsQuery.data?.products ?? [];
  const productCount = purchasedProductsQuery.data?.products.length ?? null;
  const recentInvoicedOrders = recentCommercialMotionQuery.data?.recentInvoicedOrders ?? [];

  return (
    <DefaultLayout>
      <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-4 px-3 py-6 md:px-6">
        <OverviewCustomerDetailPageHeader
          tradeName={detail.customer.tradeName}
          customerCode={detail.customer.customerCode}
        />
        <OverviewCustomerDetailHero
          customer={detail.customer}
          onOpenObservations={() => setObservationsOpen(true)}
          commercialSignals={{
            purchaseFrequencyDays: detail.commercialSummary.purchaseFrequencyDays,
            daysSinceLastPurchase: detail.commercialSummary.daysSinceLastPurchase,
          }}
          billing={{
            revenueLast30Days: detail.commercialSummary.revenueLast30Days,
            volumeLast30Days: detail.commercialSummary.volumeLast30Days,
            revenueLast12Months: detail.commercialSummary.revenueLast12Months,
            volumeLast12Months: detail.commercialSummary.volumeLast12Months,
          }}
        />
        <OverviewCustomerSellerSummary
          status={detail.status}
          recencia={{
            daysSinceLastPurchase: detail.commercialSummary.daysSinceLastPurchase,
            purchaseFrequencyDays: detail.commercialSummary.purchaseFrequencyDays,
          }}
          marginPercentWeightedByRevenue={
            detail.commercialSummary.marginPercentWeightedByRevenue
          }
          relevancia={detail.relevancia}
          topMix={detail.topMix}
          tendencia={detail.tendencia}
          stoppedProducts={detail.stoppedProductsSummary}
          onViewProducts={() =>
            setActiveTab(OVERVIEW_CUSTOMER_DETAIL_TABS.products.id)
          }
          onViewStoppedProducts={() =>
            setActiveTab(OVERVIEW_CUSTOMER_DETAIL_TABS.products.id)
          }
        />
        <OverviewCustomerDetailTabs
          activeTab={activeTab}
          onTabChange={setActiveTab}
          productCount={productCount}
          overviewPanel={
            <OverviewCustomerDetailOverviewPanel
              customerCode={customerCode}
              activeTab={activeTab}
              monthlyRows={monthlyRows}
              isMonthlyLoading={monthlyQuery.isLoading}
              isMonthlyError={monthlyQuery.isError}
              products={products}
              isProductsLoading={purchasedProductsQuery.isLoading}
              isProductsError={purchasedProductsQuery.isError}
              stoppedProductsSummary={detail.stoppedProductsSummary}
              invoicedOrders={recentInvoicedOrders}
              invoicedCountLast12Months={
                recentCommercialMotionQuery.data?.invoicedCountLast12Months ??
                detail.customer.invoicedCountLast12Months ??
                null
              }
              isMotionLoading={recentCommercialMotionQuery.isLoading}
              isMotionError={recentCommercialMotionQuery.isError}
              onViewAllMotion={() =>
                setActiveTab(OVERVIEW_CUSTOMER_DETAIL_TABS.motion.id)
              }
            />
          }
          historyPanel={
            <div className="space-y-4">
              <OverviewCustomerMonthlyEvolutionChart
                rows={monthlyRows}
                isLoading={monthlyQuery.isLoading}
                isError={monthlyQuery.isError}
                variant="full"
              />
              <OverviewCustomerMonthlyEvolutionSection
                rows={monthlyRows}
                isLoading={monthlyQuery.isLoading}
                isError={monthlyQuery.isError}
                isOpen
                showToggle={false}
                onToggle={() => undefined}
              />
            </div>
          }
          productsPanel={
            <OverviewCustomerDetailProductsPanel
              groups={mixGrupos}
              isLoading={mixGruposQuery.isLoading}
              isError={mixGruposQuery.isError}
              stoppedRows={stoppedProducts}
              isStoppedLoading={stoppedProductsQuery.isLoading}
              isStoppedError={stoppedProductsQuery.isError}
            />
          }
          motionPanel={
            <OverviewCustomerDetailMotionPanel
              lastInvoicedPurchaseAt={
                recentCommercialMotionQuery.data?.lastInvoicedPurchaseAt ??
                detail.customer.lastInvoicedPurchaseAt
              }
              lastLostOrderAt={
                recentCommercialMotionQuery.data?.lastLostOrderAt ??
                detail.customer.lastLostOrderAt
              }
              lastCommercialMovementAt={
                recentCommercialMotionQuery.data?.lastCommercialMovementAt ??
                detail.customer.lastCommercialMovementAt
              }
              invoicedCountLast12Months={
                recentCommercialMotionQuery.data?.invoicedCountLast12Months ??
                detail.customer.invoicedCountLast12Months ??
                null
              }
              lostCountLast12Months={
                recentCommercialMotionQuery.data?.lostCountLast12Months ??
                detail.customer.lostCountLast12Months ??
                null
              }
              recentInvoicedOrders={recentInvoicedOrders}
              isLoadingInvoiced={recentCommercialMotionQuery.isLoading}
              isErrorInvoiced={recentCommercialMotionQuery.isError}
            />
          }
        />
        <OverviewCustomerDetailSyncFooter
          lastSuccessfulSyncAt={detail.sync.lastSuccessfulSyncAt}
        />
      </div>
      <OverviewCustomerObservationModal
        open={observationsOpen}
        onOpenChange={setObservationsOpen}
        customerCode={customerCode}
        tradeName={detail.customer.tradeName}
        currentUserId={user?.id ?? ""}
      />
    </DefaultLayout>
  );
}

export default OverviewCustomerDetailView;
