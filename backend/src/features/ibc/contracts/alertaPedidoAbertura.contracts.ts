import type { RouteContract } from "../../../docs/openapi/contracts";
import {
  appErrorSchema,
  internalServerErrorSchema,
  unauthorizedErrorSchema,
  validationErrorSchema,
} from "../../../docs/schemas/error.schemas";
import { alertaPedidoAberturaSchemas } from "../schemas/alertaPedidoAbertura.schemas";

const authErrors = {
  "401": {
    description: "Não autenticado",
    schema: unauthorizedErrorSchema,
    componentName: "UnauthorizedError",
  },
  "500": {
    description: "Erro interno do servidor",
    schema: internalServerErrorSchema,
    componentName: "InternalServerError",
  },
} as const;

export const alertaPedidoAberturaContracts: RouteContract[] = [
  {
    method: "get",
    path: "/api/ibc/alertas-pedido-abertura",
    summary: "Lista os alertas de pedido com abertura ainda abertos para quem chama",
    description:
      "Cópias gravadas no Fechar Carga que esta pessoa ainda não dispensou, da carga mais recente para a mais antiga. Quem não era destinatário na criação não vê o alerta.",
    tags: ["IBC"],
    security: [{ bearerAuth: [] }],
    responses: {
      "200": {
        description: "Alertas ainda abertos do usuário",
        schema: alertaPedidoAberturaSchemas.lista,
        componentName: "ListaAlertasPedidoAbertura",
      },
      ...authErrors,
    },
  },
  {
    method: "post",
    path: "/api/ibc/alertas-pedido-abertura/{id}/dispensar",
    summary: "Dispensa a cópia do alerta de pedido com abertura de quem chama",
    description:
      "Some só a cópia desta pessoa. Repetir devolve o mesmo instante. Cópia de outra pessoa responde 404.",
    tags: ["IBC"],
    security: [{ bearerAuth: [] }],
    validationSchema: alertaPedidoAberturaSchemas.dispensar,
    request: { params: alertaPedidoAberturaSchemas.dispensar.shape.params },
    responses: {
      "200": {
        description: "Cópia dispensada",
        schema: alertaPedidoAberturaSchemas.dispensa,
        componentName: "DispensaAlertaPedidoAbertura",
      },
      "400": {
        description: "id inválido",
        schema: validationErrorSchema,
        componentName: "ValidationError",
      },
      "404": {
        description: "Alerta que não é cópia de quem chama (IBC_ALERTA_PEDIDO_ABERTURA_NAO_ENCONTRADO)",
        schema: appErrorSchema,
        componentName: "IbcAlertaPedidoAberturaNaoEncontradoError",
      },
      ...authErrors,
    },
  },
];
