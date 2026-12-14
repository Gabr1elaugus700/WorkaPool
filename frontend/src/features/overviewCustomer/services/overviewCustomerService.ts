import { apiFetchJson } from "@/lib/apiFetch";
import type { OverviewCustomerDetailResponse } from "../types/overviewCustomerDetail.types";
import type { OverviewCustomerListResponse } from "../types/overviewCustomerList.types";
import type { OverviewCustomerMonthlyEvolutionResponse } from "../types/overviewCustomerMonthlyEvolution.types";
import type {
  OverviewCustomerObservation,
  OverviewCustomerObservationCreateInput,
  OverviewCustomerObservationCursor,
  OverviewCustomerObservationListResponse,
  OverviewCustomerObservationUpdateInput,
} from "../types/overviewCustomerObservation.types";
import type { OverviewCustomerPurchasedProductsResponse } from "../types/overviewCustomerPurchasedProducts.types";
import type { OverviewCustomerMixGruposResponse } from "../types/overviewCustomerMixGrupos.types";
import type { OverviewCustomerStoppedProductsResponse } from "../types/overviewCustomerStoppedProducts.types";
import type { OverviewCustomerRecentCommercialMotionResponse } from "../types/overviewCustomerRecentCommercialMotion.types";
import {
  buildOverviewCustomerObservationPath,
  buildOverviewCustomerObservationsPath,
} from "../utils/overviewCustomerObservationsPath.utils";

export const OverviewCustomerService = {
  getDetail: async (
    customerCode: number,
  ): Promise<OverviewCustomerDetailResponse> => {
    return apiFetchJson<OverviewCustomerDetailResponse>(
      `/api/overview/customers/${encodeURIComponent(String(customerCode))}`,
    );
  },
  getMonthlyEvolution: async (
    customerCode: number,
  ): Promise<OverviewCustomerMonthlyEvolutionResponse> => {
    return apiFetchJson<OverviewCustomerMonthlyEvolutionResponse>(
      `/api/overview/customers/${encodeURIComponent(String(customerCode))}/monthly-evolution`,
    );
  },
  getPurchasedProducts: async (
    customerCode: number,
  ): Promise<OverviewCustomerPurchasedProductsResponse> => {
    return apiFetchJson<OverviewCustomerPurchasedProductsResponse>(
      `/api/overview/customers/${encodeURIComponent(String(customerCode))}/purchased-products`,
    );
  },
  getMixGrupos: async (
    customerCode: number,
  ): Promise<OverviewCustomerMixGruposResponse> => {
    return apiFetchJson<OverviewCustomerMixGruposResponse>(
      `/api/overview/customers/${encodeURIComponent(String(customerCode))}/mix-grupos`,
    );
  },
  getStoppedProducts: async (
    customerCode: number,
  ): Promise<OverviewCustomerStoppedProductsResponse> => {
    return apiFetchJson<OverviewCustomerStoppedProductsResponse>(
      `/api/overview/customers/${encodeURIComponent(String(customerCode))}/stopped-products`,
    );
  },
  getRecentCommercialMotion: async (
    customerCode: number,
  ): Promise<OverviewCustomerRecentCommercialMotionResponse> => {
    return apiFetchJson<OverviewCustomerRecentCommercialMotionResponse>(
      `/api/overview/customers/${encodeURIComponent(String(customerCode))}/recent-orders`,
    );
  },
  getObservations: async (
    customerCode: number,
    before?: OverviewCustomerObservationCursor,
  ): Promise<OverviewCustomerObservationListResponse> => {
    return apiFetchJson<OverviewCustomerObservationListResponse>(
      buildOverviewCustomerObservationsPath(customerCode, before),
    );
  },
  createObservation: async (
    customerCode: number,
    body: string,
  ): Promise<OverviewCustomerObservation> => {
    const payload: OverviewCustomerObservationCreateInput = { body };
    return apiFetchJson<OverviewCustomerObservation>(
      buildOverviewCustomerObservationsPath(customerCode),
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    );
  },
  updateObservation: async (
    customerCode: number,
    observationId: string,
    body: string,
  ): Promise<OverviewCustomerObservation> => {
    const payload: OverviewCustomerObservationUpdateInput = { body };
    return apiFetchJson<OverviewCustomerObservation>(
      buildOverviewCustomerObservationPath(customerCode, observationId),
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      },
    );
  },
  list: async (params: { search?: string; page?: number }): Promise<OverviewCustomerListResponse> => {
    const searchParams = new URLSearchParams();
    if (params.search && params.search.trim().length > 0) {
      searchParams.set("search", params.search.trim());
    }
    if (typeof params.page === "number" && params.page > 0) {
      searchParams.set("page", String(params.page));
    }
    const queryString = searchParams.toString();
    const path = queryString
      ? `/api/overview/customers?${queryString}`
      : "/api/overview/customers";
    return apiFetchJson<OverviewCustomerListResponse>(path);
  },
};
