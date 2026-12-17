import { z } from "zod";

const faixaPrazoSchema = z.enum(["NO_PRAZO", "ATENCAO", "PRAZO_VENCIDO"]);

const aberturaPainelLinhaSchema = z.object({
  identificador: z.string(),
  ficouEm: z.string().datetime(),
  diasNoCliente: z.number().int().nonnegative(),
  faixa: faixaPrazoSchema,
  codRep: z.number().int().nullable(),
});

const aberturaPainelClienteSchema = z.object({
  codCli: z.string().nullable(),
  cliente: z.string().nullable(),
  quantidade: z.number().int().nonnegative(),
  piorFaixa: faixaPrazoSchema,
  ibcs: z.array(aberturaPainelLinhaSchema),
});

/** Corpo 200. Sem query: o painel inteiro cabe na resposta. */
export const aberturaPainelSchemas = {
  painel: z.object({
    cards: z.object({
      total: z.number().int().nonnegative(),
      noPrazo: z.number().int().nonnegative(),
      atencao: z.number().int().nonnegative(),
      prazoVencido: z.number().int().nonnegative(),
    }),
    clientes: z.array(aberturaPainelClienteSchema),
  }),
};
