import { z } from "zod";

const nomeSchema = z
  .string({
    required_error: "Informe o nome do motivo",
    invalid_type_error: "Informe o nome do motivo",
  })
  .trim()
  .min(1, "Informe o nome do motivo");

export const motivoPerdaSchema = z.object({
  id: z.string(),
  nome: z.string(),
  ativo: z.boolean(),
});

export const motivoPerdaListSchema = z.object({
  motivos: z.array(motivoPerdaSchema),
});

export const createMotivoPerdaBodySchema = z.object({
  nome: nomeSchema,
});

export const createMotivoPerdaSchema = z.object({
  body: createMotivoPerdaBodySchema,
});

export const updateMotivoPerdaParamsSchema = z.object({
  id: z.string().min(1),
});

export const updateMotivoPerdaBodySchema = z.object({
  nome: nomeSchema.optional(),
  ativo: z.boolean().optional(),
});

export const updateMotivoPerdaSchema = z.object({
  params: updateMotivoPerdaParamsSchema,
  body: updateMotivoPerdaBodySchema,
});

export const deleteMotivoPerdaSchema = z.object({
  params: updateMotivoPerdaParamsSchema,
});
