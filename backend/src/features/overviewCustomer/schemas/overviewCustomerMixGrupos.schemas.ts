import { z } from "zod";

export const getOverviewCustomerMixGruposSchema = z.object({
  params: z.object({
    clienteId: z.coerce.number().int().positive(),
  }),
});

// Nível 2 — derivação (embalagem). `revenueShareInGroup` = fatDerivação / fatGrupo.
export const overviewCustomerMixDerivacaoSchema = z.object({
  derivationCode: z.string(),
  quantity: z.number(),
  volume: z.number(),
  revenue: z.number(),
  averagePrice: z.number(),
  marginPercentWeightedByRevenue: z.number().nullable(),
  lastPurchaseAt: z.string(),
  revenueShareInGroup: z.number(),
});

// Nível 1 — grupo. `revenueShare` = fatGrupo / fatTotalCliente.
export const overviewCustomerMixGrupoSchema = z.object({
  groupCode: z.string(),
  groupName: z.string(),
  quantity: z.number(),
  volume: z.number(),
  revenue: z.number(),
  averagePrice: z.number(),
  marginPercentWeightedByRevenue: z.number().nullable(),
  lastPurchaseAt: z.string(),
  revenueShare: z.number(),
  derivacoes: z.array(overviewCustomerMixDerivacaoSchema),
});

export const overviewCustomerMixGruposResponseSchema = z.object({
  customerCode: z.number().int().positive(),
  groups: z.array(overviewCustomerMixGrupoSchema),
});
