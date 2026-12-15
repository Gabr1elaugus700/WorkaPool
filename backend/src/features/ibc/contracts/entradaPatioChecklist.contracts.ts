import { z } from "zod";
import type { RouteContract } from "../../../docs/openapi/contracts";
import { appErrorSchema, internalServerErrorSchema, unauthorizedErrorSchema } from "../../../docs/schemas/error.schemas";
import { IbcEntradaPatioHttpSchemas } from "../http/schemas/IbcEntradaPatioSchema";

const bearer = [{ bearerAuth: [] }];
const erro = (description: string, componentName: string) => ({ description, schema: appErrorSchema, componentName });

const vinculoChecklistEntradaSchema = z.object({
  checklistModeloId: z.string().uuid(),
  situacao: z.literal("ENTRADA_PATIO"),
  vinculadoPorId: z.string(),
  vinculadoEm: z.string().datetime(),
});

const checklistDaFilaSchema = z.object({
  checklistModeloId: z.string().uuid(),
  nome: z.string(),
  inspecionada: z.boolean(),
});

const opcaoChecklistSchema = z.object({
  checklistModeloId: z.string().uuid(),
  nome: z.string(),
});

const entradaPatioFilaItemSchema = z.object({
  id: z.string().uuid(),
  ibcId: z.string().uuid(),
  identificador: z.string(),
  origem: z.enum(["RETORNO", "TROCA", "CHEGARAM_A_MAIS"]),
  abertoEm: z.string().datetime(),
  motivoInaptidao: z.enum(["AGUARDANDO_INSPECAO", "DATA_LIMITE", "INSPECAO_REPROVADA"]).nullable(),
  checklists: z.array(checklistDaFilaSchema),
  escolha: z.enum(["vincular", "substituir", "nenhuma"]),
  sugestaoChecklistModeloId: z.string().uuid().nullable(),
  opcoesChecklist: z.array(opcaoChecklistSchema),
});

export const entradaPatioChecklistContracts: RouteContract[] = [
  {
    method: "get",
    path: "/api/ibc/entradas-patio",
    tags: ["IBC"],
    security: bearer,
    summary: "Lista as entradas pendentes no pátio",
    description:
      "ADMIN e ALMOX. Devolve a fila que o caso de uso já monta. Cada item traz escolha, sugestaoChecklistModeloId e opcoesChecklist. opcoesChecklist vem em todo item, também quando a escolha é nenhuma, com os checklists de entrada ainda não vinculados. Não grava.",
    responses: {
      "200": {
        description: "Entradas pendentes no pátio",
        schema: z.array(entradaPatioFilaItemSchema),
        componentName: "EntradaPatioFila",
      },
      "401": { description: "Não autenticado", schema: unauthorizedErrorSchema, componentName: "UnauthorizedError" },
      "403": erro("Papel sem operar a entrada (IBC_ENTRADA_FORBIDDEN)", "IbcEntradaPatioFilaForbiddenError"),
      "500": { description: "Erro interno do servidor", schema: internalServerErrorSchema, componentName: "InternalServerError" },
    },
  },
  {
    method: "post",
    path: "/api/ibc/{id}/entrada-patio/checklist",
    tags: ["IBC"],
    security: bearer,
    summary: "Vincula o checklist de entrada nesta entrada pendente",
    description:
      "ADMIN e ALMOX. Com a escolha vincular, grava o vínculo. Com substituir, apaga o checklist de entrada desta entrada e grava o novo, com situacao Entrada no pátio, autor e data de agora. Enviar de novo o checklist que já está vinculado mantém esse vínculo. Recusa nenhuma. Não recalcula aptidão e não grava inspeção.",
    request: {
      params: z.object({ id: z.string() }),
      body: IbcEntradaPatioHttpSchemas.vincularChecklist,
    },
    responses: {
      "201": {
        description: "Vínculo de checklist de entrada gravado",
        schema: vinculoChecklistEntradaSchema,
        componentName: "VinculoChecklistEntrada",
      },
      "400": erro("Corpo inválido (IBC_ENTRADA_CHECKLIST_INVALID_BODY)", "IbcEntradaChecklistInvalidBodyError"),
      "401": { description: "Não autenticado", schema: unauthorizedErrorSchema, componentName: "UnauthorizedError" },
      "403": erro("Papel sem operar a entrada (IBC_ENTRADA_FORBIDDEN)", "IbcEntradaChecklistForbiddenError"),
      "404": erro(
        "IBC ausente ou baixado (IBC_NOT_FOUND), sem entrada pendente (IBC_ENTRADA_NAO_ENCONTRADA) ou checklist inexistente (IBC_CHECKLIST_NOT_FOUND)",
        "IbcEntradaChecklistNotFoundError",
      ),
      "409": erro(
        "Já tem checklist de entrada (IBC_ENTRADA_CHECKLIST_JA_DEFINIDO) ou vínculo duplicado (IBC_CHECKLIST_JA_VINCULADO)",
        "IbcEntradaChecklistConflictError",
      ),
      "422": erro(
        "Checklist inativo (IBC_CHECKLIST_INATIVO), de Vistoria (IBC_CHECKLIST_TIPO_INVALIDO) ou sem momento Entrada no pátio (IBC_ENTRADA_CHECKLIST_SEM_MOMENTO)",
        "IbcEntradaChecklistUnprocessableError",
      ),
      "500": { description: "Erro interno do servidor", schema: internalServerErrorSchema, componentName: "InternalServerError" },
    },
  },
];
