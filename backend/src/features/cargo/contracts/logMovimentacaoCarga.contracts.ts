import type { RouteContract } from "../../../docs/openapi/contracts";
import { z } from "zod";
import {
  appErrorSchema,
  internalServerErrorSchema,
  validationErrorSchema,
} from "../../../docs/schemas/error.schemas";
import { logMovimentacaoSchemas } from "../http/schemas/logMovimentacaoCarga.schemas";

const description = "Log de movimentação, da mais recente para a mais antiga, sem filtro de motivo. Página de 50 (máximo 100); before e beforeId vão juntos. VENDAS só vê pedidos do próprio codRep. codCarDestino não lista a linha na carga de destino.";
const responses = {
  "200": { description: "Trilha visível, ou lista vazia", schema: logMovimentacaoSchemas.list, componentName: "LogMovimentacaoCargaList" },
  "400": { description: "Entrada inválida", schema: validationErrorSchema, componentName: "ValidationError" },
  "401": { description: "Não autenticado", schema: appErrorSchema, componentName: "UnauthorizedError" },
  "403": { description: "Papel sem leitura de carga", schema: appErrorSchema, componentName: "ForbiddenError" },
  "500": { description: "Erro interno", schema: internalServerErrorSchema, componentName: "InternalServerError" },
} as const;
function contrato(
  path: string,
  summary: string,
  validationSchema: z.ZodObject<z.ZodRawShape>,
  params: z.ZodObject<z.ZodRawShape>,
): RouteContract {
  return {
    method: "get",
    path,
    summary,
    description,
    tags: ["Cargo"],
    validationSchema,
    request: { params, query: logMovimentacaoSchemas.queryObject },
    responses,
  };
}

export const logMovimentacaoCargaContracts: RouteContract[] = [
  contrato(
    "/api/cargo/{codCar}/movimentos",
    "Consulta o log de movimentação da carga",
    logMovimentacaoSchemas.porCarga,
    logMovimentacaoSchemas.porCarga.shape.params,
  ),
  contrato(
    "/api/cargo/pedido/{numPed}/movimentos",
    "Consulta o log de movimentação do pedido",
    logMovimentacaoSchemas.porPedido,
    logMovimentacaoSchemas.porPedido.shape.params,
  ),
];
