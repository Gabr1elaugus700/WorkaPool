import { z } from "zod";

const motivo = z.string().trim().min(1).max(500);

export const IbcSaldoHttpSchemas = {
  lancamento: z.discriminatedUnion("tipo", [
    z.object({
      tipo: z.literal("CREDITO_RETORNO"),
      ibcId: z.string().uuid(),
      motivo,
    }),
    z.object({
      tipo: z.literal("ABATIMENTO"),
      codRep: z.number().int().positive().nullable(),
      codCli: z.string().trim().min(1),
      quantidade: z.number().int().positive(),
      motivo,
    }),
    z.object({
      tipo: z.literal("AJUSTE"),
      codRep: z.number().int().positive(),
      codCli: z.string().trim().min(1).nullable().optional(),
      cliente: z.string().trim().min(1).max(200).nullable().optional(),
      quantidade: z.number().int().refine((valor) => valor !== 0),
      motivo,
    }),
  ]),
};
