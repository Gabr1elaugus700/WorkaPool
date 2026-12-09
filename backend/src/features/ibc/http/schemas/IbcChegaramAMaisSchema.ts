import { z } from "zod";

export const IbcChegaramAMaisHttpSchemas = {
  busca: z.object({
    busca: z.string().trim().max(40).optional().default(""),
  }),
  apontarAbertura: z.object({
    ibcId: z.string().uuid(),
  }),
} as const;
