import { z } from "zod";

const destino = z.enum(["FICOU", "RETORNOU", "TROCA"]);
const modalidade = z.enum(["VENDA", "EMPRESTIMO"]);
const classificacaoTroca = z.enum(["REALIZADA", "SEM_IDENTIFICADOR", "FUTURA"]);

export const IbcConciliacaoHttpSchemas = {
  stage: z.object({
    homologado: z.boolean(),
    grupoCodigo: z.string().trim().min(1).optional(),
  }),
  troca: z.object({
    alocacaoIbcId: z.string().uuid(),
    produtoId: z.string().uuid(),
    dataLimite: z.coerce.date(),
  }),
  fechar: z.object({
    confirmacoes: z.array(z.object({ numPed: z.string().min(1) })).max(200).optional(),
  }),
  reabrir: z.object({}),
  salvar: z.object({
    itens: z
      .array(z.object({
        alocacaoIbcId: z.string().uuid(),
        destino,
        numPed: z.string().min(1).optional(),
        modalidade: modalidade.nullable().optional(),
        classificacaoTroca: classificacaoTroca.optional(),
        identificadorVoltou: z.string().trim().min(1).optional(),
      }))
      .max(500)
      .optional(),
    retornosSemId: z
      .array(z.object({
        chaveCliente: z.string().min(1),
        quantidadePapel: z.number().int().min(0).max(999),
        confirmouDivergencia: z.boolean().optional(),
      }))
      .max(200)
      .optional(),
    chegaramAMais: z.number().int().min(0).optional(),
    chegaramAMaisLinhas: z.array(z.object({
      identificador: z.string().trim().min(1).optional(),
      semIdentificador: z.boolean().optional(),
    })).max(200).optional(),
  }),
} as const;
