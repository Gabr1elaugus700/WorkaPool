import type { RouteContract } from "../../../docs/openapi/contracts";
import { appErrorSchema, internalServerErrorSchema } from "../../../docs/schemas/error.schemas";
import {
  createMotivoPerdaBodySchema,
  createMotivoPerdaSchema,
  deleteMotivoPerdaSchema,
  motivoPerdaListSchema,
  motivoPerdaSchema,
  updateMotivoPerdaBodySchema,
  updateMotivoPerdaSchema,
} from "../http/schemas/motivoPerdaSchemas";

const bearer = [{ bearerAuth: [] }];

const catalogErrors = {
  "400": {
    description: "Nome vazio ou body inválido",
    schema: appErrorSchema,
    componentName: "MotivoPerdaValidationError",
  },
  "401": {
    description: "Não autenticado",
    schema: appErrorSchema,
    componentName: "MotivoPerdaUnauthorizedError",
  },
  "403": {
    description: "Papel sem permissão para gerir o cadastro",
    schema: appErrorSchema,
    componentName: "MotivoPerdaForbiddenError",
  },
  "500": {
    description: "Erro interno do servidor",
    schema: internalServerErrorSchema,
    componentName: "InternalServerError",
  },
} as const;

export const motivoPerdaContracts: RouteContract[] = [
  {
    method: "get",
    path: "/api/motivos-perda",
    summary: "Lista Motivos de Perda",
    description:
      "ADMIN e GERENTE_DPTO recebem ativos e inativos. Os demais papéis autenticados recebem só ativos.",
    tags: ["Motivos de Perda"],
    security: bearer,
    responses: {
      "200": {
        description: "Motivos visíveis para o papel",
        schema: motivoPerdaListSchema,
        componentName: "MotivoPerdaList",
      },
      "401": catalogErrors["401"],
      "500": catalogErrors["500"],
    },
  },
  {
    method: "post",
    path: "/api/motivos-perda",
    summary: "Cadastra um Motivo de Perda",
    description: "Nome obrigatório, único sem distinguir maiúsculas. O motivo nasce ativo.",
    tags: ["Motivos de Perda"],
    security: bearer,
    validationSchema: createMotivoPerdaSchema,
    request: {
      body: createMotivoPerdaBodySchema,
    },
    responses: {
      "201": {
        description: "Motivo cadastrado",
        schema: motivoPerdaSchema,
        componentName: "MotivoPerda",
      },
      "409": {
        description: "Já existe um motivo com esse nome",
        schema: appErrorSchema,
        componentName: "MotivoPerdaNomeDuplicadoError",
      },
      ...catalogErrors,
    },
  },
  {
    method: "patch",
    path: "/api/motivos-perda/{id}",
    summary: "Edita, ativa ou desativa um Motivo de Perda",
    description: "Altera o nome, o flag ativo, ou os dois. Ativar e desativar são a edição desse flag.",
    tags: ["Motivos de Perda"],
    security: bearer,
    validationSchema: updateMotivoPerdaSchema,
    request: {
      params: updateMotivoPerdaSchema.shape.params,
      body: updateMotivoPerdaBodySchema,
    },
    responses: {
      "200": {
        description: "Motivo atualizado",
        schema: motivoPerdaSchema,
        componentName: "MotivoPerda",
      },
      "404": {
        description: "Motivo não encontrado",
        schema: appErrorSchema,
        componentName: "MotivoPerdaNaoEncontradoError",
      },
      "409": {
        description: "Já existe um motivo com esse nome",
        schema: appErrorSchema,
        componentName: "MotivoPerdaNomeDuplicadoError",
      },
      ...catalogErrors,
    },
  },
  {
    method: "delete",
    path: "/api/motivos-perda/{id}",
    summary: "Exclui um Motivo de Perda sem justificativa",
    description: "Permitido quando nenhuma justificativa aponta para o motivo.",
    tags: ["Motivos de Perda"],
    security: bearer,
    validationSchema: deleteMotivoPerdaSchema,
    request: {
      params: deleteMotivoPerdaSchema.shape.params,
    },
    responses: {
      "204": {
        description: "Motivo excluído",
      },
      "404": {
        description: "Motivo não encontrado",
        schema: appErrorSchema,
        componentName: "MotivoPerdaNaoEncontradoError",
      },
      ...catalogErrors,
    },
  },
];
