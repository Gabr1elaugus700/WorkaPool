import { z } from "zod";
import type { RouteContract } from "../../../docs/openapi/contracts";
import {
  appErrorSchema,
  internalServerErrorSchema,
  unauthorizedErrorSchema,
  validationErrorSchema,
} from "../../../docs/schemas/error.schemas";
import { IbcConciliacaoHttpSchemas } from "../http/schemas/IbcConciliacaoSchema";

const bearer = [{ bearerAuth: [] }];
const codCarParams = z.object({ codCar: z.coerce.number().int() });

const produtoIncompativelSchema = z.object({
  error: z.string(),
  code: z.literal("IBC_PRODUTO_INCOMPATIVEL"),
  details: z.object({
    identificador: z.string(),
    grupoContainer: z.string().nullable(),
    gruposPermitidos: z.array(z.string()),
  }),
});

const conflito = {
  description:
    "Produto incompatível (IBC_PRODUTO_INCOMPATIVEL) com details { identificador, grupoContainer, gruposPermitidos }. Outros conflitos usam o mesmo envelope com details próprios.",
  schema: produtoIncompativelSchema,
  componentName: "IbcProdutoIncompativelError",
};

const comum = {
  "400": { description: "Entrada inválida", schema: validationErrorSchema, componentName: "ValidationError" },
  "401": { description: "Não autenticado", schema: unauthorizedErrorSchema, componentName: "UnauthorizedError" },
  "403": { description: "Papel sem escrita na viagem (IBC_VIAGEM_FORBIDDEN)", schema: appErrorSchema, componentName: "IbcViagemForbiddenError" },
  "409": conflito,
  "422": { description: "Ficou ou troca sem pedido elegível (IBC_CONCILIACAO_PEDIDO)", schema: appErrorSchema, componentName: "IbcConciliacaoPedidoError" },
  "500": { description: "Erro interno do servidor", schema: internalServerErrorSchema, componentName: "InternalServerError" },
};

const itemConciliacaoSchema = z.object({
  alocacaoIbcId: z.string(),
  identificador: z.string(),
  corHex: z.string().nullable(),
  grupoCodigo: z.string().nullable(),
  universal: z.boolean(),
  homologado: z.boolean(),
  destino: z.enum(["FICOU", "RETORNOU", "TROCA"]).nullable(),
  numPed: z.string().nullable(),
});

const gravadaSchema = z.object({
  codCar: z.number(),
  expedicaoIbcId: z.string(),
  chegaramAMais: z.number().int(),
  itens: z.array(itemConciliacaoSchema),
  pedidos: z.array(z.object({
    numPed: z.string(),
    posCar: z.number().nullable(),
    gruposCodigo: z.array(z.string()),
    vendedor: z.string().nullable(),
  })),
});

const consultaSchema = gravadaSchema.extend({
  viagemFechadaEm: z.string().datetime().nullable(),
  clientes: z.array(z.unknown()),
});

export const conciliacaoViagemContracts: RouteContract[] = [
  {
    method: "get",
    path: "/api/ibc/expedicoes/{codCar}/conciliacao",
    tags: ["IBC"],
    security: bearer,
    summary: "Consulta destinos parciais e Chegaram a mais",
    description:
      "Viagem aberta: containers sem pedido escolhido. Inclui placa (corHex, grupo, universal, homologado), pedidos com posCar e gruposCodigo, e chegaramAMais.",
    request: { params: codCarParams },
    responses: {
      "200": { description: "Conciliação", schema: consultaSchema, componentName: "ConciliacaoViagemConsulta" },
      ...comum,
    },
  },
  {
    method: "put",
    path: "/api/ibc/expedicoes/{codCar}/conciliacao",
    tags: ["IBC"],
    security: bearer,
    summary: "Grava o destino de cada container na volta",
    description:
      "Ficou e troca checam o container contra os gruposCodigo do pedido apontado: universal, ou grupo do container entre os grupos com configuração. Legado HM#### nunca é compatível. Retornou não checa produto.",
    validationSchema: IbcConciliacaoHttpSchemas.salvar,
    request: { params: codCarParams, body: IbcConciliacaoHttpSchemas.salvar },
    responses: {
      "200": { description: "Conciliação gravada", schema: gravadaSchema, componentName: "ConciliacaoViagemGravada" },
      ...comum,
    },
  },
  {
    method: "post",
    path: "/api/ibc/expedicoes/{codCar}/fechar-viagem",
    tags: ["IBC"],
    security: bearer,
    summary: "Fecha a viagem depois de repetir a compatibilidade",
    description:
      "Antes de gravar, repete a checagem de ficou e troca. Retornou não checa. O fechar expedição continua só pelo total da carga.",
    validationSchema: IbcConciliacaoHttpSchemas.fechar,
    request: { params: codCarParams, body: IbcConciliacaoHttpSchemas.fechar },
    responses: {
      "200": {
        description: "Viagem fechada",
        schema: z.object({ codCar: z.number(), expedicaoIbcId: z.string(), viagemFechadaEm: z.string().datetime() }),
        componentName: "ViagemIbcFechada",
      },
      ...comum,
    },
  },
  {
    method: "post",
    path: "/api/ibc/expedicoes/{codCar}/reabrir-viagem",
    tags: ["IBC"],
    security: bearer,
    summary: "Reabre a viagem fechada da carga",
    description:
      "Comando sem corpo. Desfaz o fechamento a partir das marcas já gravadas e devolve a carga para Em viagem. Não reescreve a conciliação. ADMIN e GERENTE_DPTO. ALMOX recebe 403 IBC_VIAGEM_REABERTURA_FORBIDDEN.",
    validationSchema: IbcConciliacaoHttpSchemas.reabrir,
    request: { params: codCarParams, body: IbcConciliacaoHttpSchemas.reabrir },
    responses: {
      "200": {
        description: "Viagem reaberta",
        schema: z.object({ codCar: z.number(), expedicaoIbcId: z.string() }),
        componentName: "ViagemIbcReaberta",
      },
      ...comum,
      "403": {
        description: "Papel sem reabertura (IBC_VIAGEM_REABERTURA_FORBIDDEN)",
        schema: appErrorSchema,
        componentName: "IbcViagemReaberturaForbiddenError",
      },
      "409": {
        description:
          "Viagem não fechada (IBC_VIAGEM_NAO_FECHADA), entrada deste fechamento já concluída, inclusive Chegaram a mais ligada ao card (IBC_REABERTURA_ENTRADA_CONCLUIDA), inspeção deste fechamento ainda gravada (IBC_REABERTURA_INSPECAO_NAO_CANCELADA), stage de troca já cadastrado (IBC_REABERTURA_STAGE_CADASTRADO), Chegaram a mais cadastrado como IBC novo (IBC_REABERTURA_CHEGARAM_A_MAIS_CADASTRADO), custódia diferente do fechamento (IBC_REABERTURA_ESTADO_DIVERGENTE) ou saldo posterior (IBC_REABERTURA_SALDO_POSTERIOR).",
        schema: appErrorSchema,
        componentName: "IbcReaberturaConflitoError",
      },
    },
  },
  {
    method: "post",
    path: "/api/ibc/expedicoes/{codCar}/cancelar-inspecao-entrada",
    tags: ["IBC"],
    security: bearer,
    summary: "Cancela a inspeção e a entrada deste fechamento",
    description:
      "ADMIN e GERENTE_DPTO. O corpo exige confirmado: true. Desfaz a inspeção e a entrada deste fechamento, inclusive a entrada CHEGARAM_A_MAIS ligada ao card, para a reabertura voltar a ser possível. Chegaram a mais já concluído volta para Entrada, como Retornou, e não é tratado como Troca. Não limpa viagemFechadaEm, não devolve a carga para Em viagem e não restaura a quantidade. ALMOX recebe 403 IBC_CANCELAR_INSPECAO_ENTRADA_FORBIDDEN. Confirmação ausente ou falsa é 400 IBC_CANCELAR_INSPECAO_ENTRADA_CONFIRMACAO, antes de gravar.",
    validationSchema: IbcConciliacaoHttpSchemas.cancelarInspecaoEntrada,
    request: { params: codCarParams, body: IbcConciliacaoHttpSchemas.cancelarInspecaoEntrada },
    responses: {
      "200": {
        description: "Inspeção e entrada canceladas; a viagem continua fechada",
        schema: z.object({ codCar: z.number(), expedicaoIbcId: z.string() }),
        componentName: "InspecaoEntradaIbcCancelada",
      },
      ...comum,
      "400": {
        description: "Confirmação ausente ou falsa (IBC_CANCELAR_INSPECAO_ENTRADA_CONFIRMACAO)",
        schema: appErrorSchema,
        componentName: "IbcCancelarInspecaoEntradaConfirmacaoError",
      },
      "403": {
        description: "Papel sem cancelamento (IBC_CANCELAR_INSPECAO_ENTRADA_FORBIDDEN)",
        schema: appErrorSchema,
        componentName: "IbcCancelarInspecaoEntradaForbiddenError",
      },
      "409": {
        description: "Viagem não fechada (IBC_VIAGEM_NAO_FECHADA)",
        schema: appErrorSchema,
        componentName: "IbcCancelarInspecaoEntradaConflitoError",
      },
    },
  },
];
