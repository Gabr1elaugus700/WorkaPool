import { z } from "zod";
import type { RouteContract } from "../../../docs/openapi/contracts";
import {
  appErrorSchema,
  internalServerErrorSchema,
  unauthorizedErrorSchema,
} from "../../../docs/schemas/error.schemas";
import { IbcChegaramAMaisHttpSchemas } from "../http/schemas/IbcChegaramAMaisSchema";
import { IbcEntradaPatioHttpSchemas } from "../http/schemas/IbcEntradaPatioSchema";

const bearer = [{ bearerAuth: [] }];
const cardParams = z.object({ cardId: z.string().min(1) });
const erro = (description: string, componentName: string) => ({
  description,
  schema: appErrorSchema,
  componentName,
});

const auth = {
  "401": { description: "Não autenticado", schema: unauthorizedErrorSchema, componentName: "UnauthorizedError" },
  "500": { description: "Erro interno do servidor", schema: internalServerErrorSchema, componentName: "InternalServerError" },
};

const viagemForbidden = erro("Papel sem escrita na viagem (IBC_VIAGEM_FORBIDDEN)", "IbcChegaramAMaisViagemForbiddenError");
const bodyInvalido = erro("Corpo ou consulta inválidos (IBC_CHEGARAM_A_MAIS_INVALID_BODY)", "IbcChegaramAMaisInvalidBodyError");

const aberturaItem = z.object({
  ibcId: z.string(),
  identificador: z.string(),
  codCli: z.string().nullable(),
  cliente: z.string().nullable(),
  numPed: z.string().nullable(),
});

const aberturaApontada = z.object({
  cardId: z.string(),
  ibcId: z.string(),
  identificador: z.string(),
  entradaPatioId: z.string(),
  origem: z.literal("CHEGARAM_A_MAIS"),
  resolucao: z.literal("ABERTURA"),
});

const vendaItem = z.object({
  ibcId: z.string(),
  identificador: z.string(),
  cliente: z.string().nullable(),
  codRep: z.number().nullable(),
  numPed: z.string().nullable(),
});

const vendaApontada = z.object({
  cardId: z.string(),
  ibcId: z.string(),
  identificador: z.string(),
  entradaPatioId: z.string(),
  origem: z.literal("CHEGARAM_A_MAIS"),
  codRep: z.number().nullable(),
});

const cadastro = z.object({
  cardId: z.string(),
  ibcId: z.string(),
  identificador: z.string(),
  entradaPatioIbcId: z.string(),
});

export const chegaramAMaisContracts: RouteContract[] = [
  {
    method: "get",
    path: "/api/ibc/chegaram-a-mais/aberturas",
    tags: ["IBC"],
    security: bearer,
    summary: "Busca aberturas em aberto na empresa",
    description:
      "ADMIN e ALMOX. Lista containers em custódia no cliente, sem baixa e com alocação aberta. `busca` filtra o identificador. Não grava.",
    validationSchema: IbcChegaramAMaisHttpSchemas.buscaAbertura,
    request: { query: IbcChegaramAMaisHttpSchemas.buscaAbertura },
    responses: {
      "200": {
        description: "Aberturas que podem ser apontadas",
        schema: z.object({ aberturas: z.array(aberturaItem) }),
        componentName: "AberturasChegaramAMais",
      },
      "400": bodyInvalido,
      "403": viagemForbidden,
      ...auth,
    },
  },
  {
    method: "post",
    path: "/api/ibc/entrar-chegaram-a-mais/{cardId}/abertura",
    tags: ["IBC"],
    security: bearer,
    summary: "Aponta a abertura no card de Chegaram a mais",
    description:
      "Fecha a dívida daquele container no cliente da custódia e abre a entrada dele para inspeção. Sem essa dívida, ou com dívida de outro cliente, recusa e não grava.",
    validationSchema: IbcChegaramAMaisHttpSchemas.apontarAbertura,
    request: { params: cardParams, body: IbcChegaramAMaisHttpSchemas.apontarAbertura },
    responses: {
      "201": { description: "Abertura apontada", schema: aberturaApontada, componentName: "AberturaChegaramAMaisApontada" },
      "400": bodyInvalido,
      "403": viagemForbidden,
      "404": erro("Card não encontrado (IBC_CHEGARAM_A_MAIS_NAO_ENCONTRADO)", "IbcChegaramAMaisAberturaNotFoundError"),
      "409": erro(
        "Card já resolvido (IBC_CHEGARAM_A_MAIS_JA_RESOLVIDO) ou container já apontado em outro card (IBC_CHEGARAM_A_MAIS_IBC_OCUPADO)",
        "IbcChegaramAMaisAberturaConflitoError",
      ),
      "422": erro(
        "Não é abertura (IBC_CHEGARAM_A_MAIS_INVALIDO) ou a dívida não é a deste container no cliente que o tem (IBC_CHEGARAM_A_MAIS_DIVIDA_DIVERGENTE)",
        "IbcChegaramAMaisAberturaInvalidaError",
      ),
      ...auth,
    },
  },
  {
    method: "get",
    path: "/api/ibc/chegaram-a-mais/vendas",
    tags: ["IBC"],
    security: bearer,
    summary: "Busca vendas pelo identificador",
    description: "ADMIN e ALMOX. `q` é obrigatório. Lista IBCs com baixa Venda ainda não baixados do pool.",
    validationSchema: IbcChegaramAMaisHttpSchemas.busca,
    request: { query: IbcChegaramAMaisHttpSchemas.busca },
    responses: {
      "200": { description: "Vendas encontradas", schema: z.array(vendaItem), componentName: "VendasChegaramAMais" },
      "400": bodyInvalido,
      "403": viagemForbidden,
      ...auth,
    },
  },
  {
    method: "post",
    path: "/api/ibc/entrar-chegaram-a-mais/{cardId}/venda",
    tags: ["IBC"],
    security: bearer,
    summary: "Aponta a venda no card de Chegaram a mais",
    description:
      "Gera crédito de container do representante da saída e abre a entrada para inspeção. Não abate abertura.",
    validationSchema: IbcChegaramAMaisHttpSchemas.venda,
    request: { params: cardParams, body: IbcChegaramAMaisHttpSchemas.venda },
    responses: {
      "200": { description: "Venda apontada", schema: vendaApontada, componentName: "VendaChegaramAMaisApontada" },
      "400": erro(
        "Consulta ou card inválidos (IBC_CHEGARAM_A_MAIS_INVALID_BODY ou IBC_CHEGARAM_A_MAIS_NAO_ENCONTRADO)",
        "IbcChegaramAMaisVendaInvalidBodyError",
      ),
      "403": viagemForbidden,
      "404": erro("Card não encontrado (IBC_CHEGARAM_A_MAIS_NAO_ENCONTRADO)", "IbcChegaramAMaisVendaNotFoundError"),
      "409": erro(
        "Card já resolvido (IBC_CHEGARAM_A_MAIS_JA_RESOLVIDO) ou container já apontado em outro card (IBC_CHEGARAM_A_MAIS_IBC_OCUPADO)",
        "IbcChegaramAMaisVendaConflitoError",
      ),
      "422": erro(
        "Identificador que não é venda (IBC_CHEGARAM_A_MAIS_ORIGEM_INVALIDA)",
        "IbcChegaramAMaisVendaOrigemInvalidaError",
      ),
      ...auth,
    },
  },
  {
    method: "post",
    path: "/api/ibc/entrar-chegaram-a-mais/{cardId}/cadastro",
    tags: ["IBC"],
    security: bearer,
    summary: "Cadastra IBC novo no card sem origem",
    description:
      "ADMIN e ALMOX. Mesmo cadastro da Gestão de IBC. O card vira a entrada do IBC novo e não fecha abertura.",
    validationSchema: IbcEntradaPatioHttpSchemas.cadastroChegaramAMais,
    request: { params: cardParams, body: IbcEntradaPatioHttpSchemas.cadastroChegaramAMais },
    responses: {
      "201": { description: "IBC cadastrado no card", schema: cadastro, componentName: "IbcChegaramAMaisCadastrado" },
      "400": erro(
        "Corpo inválido (IBC_CADASTRO_INVALID_BODY), data limite no passado (IBC_DATA_LIMITE_INVALIDA) ou card ausente na rota (IBC_CHEGARAM_A_MAIS_NAO_ENCONTRADO)",
        "IbcChegaramAMaisCadastroValidationError",
      ),
      "403": erro("Papel sem operar a entrada (IBC_ENTRADA_FORBIDDEN)", "IbcChegaramAMaisCadastroForbiddenError"),
      "404": erro("Card não encontrado (IBC_CHEGARAM_A_MAIS_NAO_ENCONTRADO)", "IbcChegaramAMaisCadastroNotFoundError"),
      "409": erro(
        "Card já resolvido (IBC_CHEGARAM_A_MAIS_JA_RESOLVIDO) ou entrada já aberta (IBC_ENTRADA_JA_ABERTA)",
        "IbcChegaramAMaisCadastroConflitoError",
      ),
      "422": erro(
        "Homologado sem grupo (IBC_PRODUTO_OBRIGATORIO) ou placa sem configuração (IBC_PRODUTO_NAO_CONFIGURADO)",
        "IbcChegaramAMaisCadastroProdutoError",
      ),
      ...auth,
    },
  },
];
