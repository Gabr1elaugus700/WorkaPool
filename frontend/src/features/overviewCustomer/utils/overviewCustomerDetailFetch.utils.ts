import type { OverviewCustomerDetailTabId } from "../components/detail/overviewCustomerDetailTabs.constants";

export function shouldFetchMonthlyEvolution(activeTab: OverviewCustomerDetailTabId): boolean {
  return activeTab === "overview" || activeTab === "history";
}

export function shouldFetchPurchasedProducts(activeTab: OverviewCustomerDetailTabId): boolean {
  // Per-SKU products only feed the Visão Geral (ABC concentration card); the
  // flat table left the Produtos tab, so this no longer runs there.
  return activeTab === "overview";
}

export function shouldFetchRecentCommercialMotion(
  activeTab: OverviewCustomerDetailTabId,
): boolean {
  return activeTab === "overview" || activeTab === "motion";
}

export function shouldFetchStoppedProducts(
  activeTab: OverviewCustomerDetailTabId,
): boolean {
  return activeTab === "overview" || activeTab === "products";
}

export function shouldFetchMixGrupos(
  activeTab: OverviewCustomerDetailTabId,
): boolean {
  // Needed on products (the tree) and on overview (the tab badge counts grupos,
  // so it must be available on the client's first paint).
  return activeTab === "overview" || activeTab === "products";
}
