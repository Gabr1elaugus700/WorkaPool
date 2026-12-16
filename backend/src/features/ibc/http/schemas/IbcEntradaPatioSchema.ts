import { z } from "zod";

export const IbcEntradaPatioHttpSchemas = {
  abrir: z.object({
    origem: z.enum(["RETORNO", "TROCA"]),
  }),
  cadastroChegaramAMais: z.object({
    dataLimite: z.coerce.date(),
    homologado: z.boolean(),
    grupoCodigo: z.string().trim().max(10).optional().nullable(),
  }),
  vincularChecklist: z.object({
    checklistModeloId: z.string().uuid(),
  }),
} as const;
