import { z } from "zod";

export const IbcChegaramAMaisHttpSchemas = {
  busca: z.object({
    q: z.string().trim().min(1).max(40),
  }),
  venda: z.object({
    identificador: z.string().trim().min(1).max(40),
  }),
} as const;
