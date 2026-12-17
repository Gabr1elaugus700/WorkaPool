import type { RouteContract } from "../../../docs/openapi/contracts";
import {
  appErrorSchema,
  internalServerErrorSchema,
  unauthorizedErrorSchema,
} from "../../../docs/schemas/error.schemas";
import { aberturaPainelSchemas } from "../schemas/aberturaPainel.schemas";

const authErrors = {
  "401": {
    description: "Não autenticado",
    schema: unauthorizedErrorSchema,
    componentName: "UnauthorizedError",
  },
  "403": {
    description: "USER e MOTORISTA não leem o painel de aberturas (IBC_ABERTURAS_FORBIDDEN)",
    schema: appErrorSchema,
    componentName: "IbcAberturasForbiddenError",
  },
  "500": {
    description: "Erro interno do servidor",
    schema: internalServerErrorSchema,
    componentName: "InternalServerError",
  },
} as const;

export const aberturaPainelContracts: RouteContract[] = [
  {
    method: "get",
    path: "/api/ibc/aberturas",
    summary: "Lista as aberturas de IBC que ainda estão no cliente",
    description:
      "Somente leitura. Cards e blocos já vêm no escopo do leitor. ADMIN, ALMOX, LOGISTICA e GERENTE_DPTO veem todas as linhas, com codRep. VENDAS vê só o codRep do JWT; sem codRep inteiro maior que zero o documento vem vazio (999 é um representante, não curinga). Não grava saldo. Sem query e sem paginação.",
    tags: ["IBC"],
    security: [{ bearerAuth: [] }],
    responses: {
      "200": {
        description: "Aberturas do escopo, do ficou mais antigo ao mais novo",
        schema: aberturaPainelSchemas.painel,
        componentName: "PainelAberturas",
      },
      ...authErrors,
    },
  },
];
