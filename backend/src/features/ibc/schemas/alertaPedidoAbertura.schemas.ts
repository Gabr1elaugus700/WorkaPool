import { z } from "zod";

const alertaPedidoAberturaSchema = z.object({
  id: z.string().uuid(),
  codCar: z.number().int(),
  codCli: z.string(),
  cliente: z.string(),
  texto: z.string(),
  fechadaEm: z.string().datetime(),
});

export const alertaPedidoAberturaSchemas = {
  alerta: alertaPedidoAberturaSchema,
  lista: z.object({ alertas: z.array(alertaPedidoAberturaSchema) }),
  dispensa: z.object({
    id: z.string().uuid(),
    dispensadoEm: z.string().datetime(),
  }),
  dispensar: z.object({ params: z.object({ id: z.string().uuid() }) }),
};
