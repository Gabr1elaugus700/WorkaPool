import { z } from "zod";
import { MotivoLogMovimentacaoCarga, OrigemLogMovimentacaoCarga, Role } from "@prisma/client";

const queryObject = z.object({
  limit: z.coerce.number().int().positive().max(100).optional(),
  before: z.string().datetime().optional(),
  beforeId: z.string().trim().min(1).optional(),
});
const query = queryObject.refine(
  (value) => (value.before === undefined) === (value.beforeId === undefined),
  { message: "before e beforeId devem ser enviados juntos", path: ["beforeId"] },
);
const idParam = z.coerce.number().int().positive();
const porCarga = z.object({ params: z.object({ codCar: idParam }), query });
const porPedido = z.object({ params: z.object({ numPed: idParam }), query });
const nullableInt = z.number().int().nullable();
const list = z.array(z.object({
  id: z.string(), codCar: z.number().int(), numPed: z.number().int(),
  ocorridoEm: z.string().datetime(), origem: z.nativeEnum(OrigemLogMovimentacaoCarga),
  usuarioId: z.string().nullable(), role: z.nativeEnum(Role).nullable(),
  motivo: z.nativeEnum(MotivoLogMovimentacaoCarga),
  sitpedAntes: nullableInt, sitpedAgora: nullableInt, codCarDestino: nullableInt,
  pesoConfirmado: z.number().nullable(), pesoObservado: z.number().nullable(),
  posCarAntes: nullableInt, posCarAgora: nullableInt,
}));

export const logMovimentacaoSchemas = { queryObject, query, porCarga, porPedido, list };
