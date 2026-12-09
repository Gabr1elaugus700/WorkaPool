import { z } from "zod";

export const IbcChegaramAMaisHttpSchemas = {
  buscaAbertura: z.object({
    busca: z.string().trim().max(40).optional().default(""),
  }),
  apontarAbertura: z.object({
    ibcId: z.string().uuid(),
  }),
  busca: z.object({
    q: z.string().trim().min(1).max(40),
  }),
  venda: z.object({
    identificador: z.string().trim().min(1).max(40),
  }),
} as const;
