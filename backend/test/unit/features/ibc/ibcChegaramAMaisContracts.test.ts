import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildOpenApiDocument } from "../../../../src/docs/openapi/buildOpenApi";
import { ibcPaths } from "../../../../src/docs/paths/ibc.paths";

type Operacao = { responses: Record<string, { description?: string }> };

function operacao(path: string, method: "get" | "post"): Operacao {
  const document = buildOpenApiDocument(ibcPaths) as {
    paths: Record<string, Partial<Record<"get" | "post", Operacao>>>;
  };
  const item = document.paths[path]?.[method];
  assert.ok(item, `${method} ${path}`);
  return item;
}

describe("OpenAPI de Chegaram a mais", () => {
  it("documenta busca, apontamento e cadastro com o status e os erros de cada rota", () => {
    const aberturas = operacao("/api/ibc/chegaram-a-mais/aberturas", "get");
    assert.ok(aberturas.responses["200"]);
    assert.match(aberturas.responses["400"]?.description ?? "", /IBC_CHEGARAM_A_MAIS_INVALID_BODY/);
    assert.match(aberturas.responses["403"]?.description ?? "", /IBC_VIAGEM_FORBIDDEN/);

    const abertura = operacao("/api/ibc/entrar-chegaram-a-mais/{cardId}/abertura", "post");
    assert.ok(abertura.responses["201"]);
    assert.match(abertura.responses["404"]?.description ?? "", /IBC_CHEGARAM_A_MAIS_NAO_ENCONTRADO/);
    assert.match(abertura.responses["409"]?.description ?? "", /IBC_CHEGARAM_A_MAIS_JA_RESOLVIDO/);
    assert.match(abertura.responses["409"]?.description ?? "", /IBC_CHEGARAM_A_MAIS_IBC_OCUPADO/);
    assert.match(abertura.responses["422"]?.description ?? "", /IBC_CHEGARAM_A_MAIS_INVALIDO/);
    assert.match(abertura.responses["422"]?.description ?? "", /IBC_CHEGARAM_A_MAIS_DIVIDA_DIVERGENTE/);

    const vendas = operacao("/api/ibc/chegaram-a-mais/vendas", "get");
    assert.ok(vendas.responses["200"]);
    assert.match(vendas.responses["403"]?.description ?? "", /IBC_VIAGEM_FORBIDDEN/);

    const venda = operacao("/api/ibc/entrar-chegaram-a-mais/{cardId}/venda", "post");
    assert.ok(venda.responses["200"]);
    assert.match(venda.responses["404"]?.description ?? "", /IBC_CHEGARAM_A_MAIS_NAO_ENCONTRADO/);
    assert.match(venda.responses["409"]?.description ?? "", /IBC_CHEGARAM_A_MAIS_IBC_OCUPADO/);
    assert.match(venda.responses["422"]?.description ?? "", /IBC_CHEGARAM_A_MAIS_ORIGEM_INVALIDA/);

    const cadastro = operacao("/api/ibc/entrar-chegaram-a-mais/{cardId}/cadastro", "post");
    assert.ok(cadastro.responses["201"]);
    assert.match(cadastro.responses["400"]?.description ?? "", /IBC_DATA_LIMITE_INVALIDA/);
    assert.match(cadastro.responses["403"]?.description ?? "", /IBC_ENTRADA_FORBIDDEN/);
    assert.match(cadastro.responses["404"]?.description ?? "", /IBC_CHEGARAM_A_MAIS_NAO_ENCONTRADO/);
    assert.match(cadastro.responses["409"]?.description ?? "", /IBC_CHEGARAM_A_MAIS_JA_RESOLVIDO/);
    assert.match(cadastro.responses["422"]?.description ?? "", /IBC_PRODUTO_OBRIGATORIO/);
    assert.match(cadastro.responses["422"]?.description ?? "", /IBC_PRODUTO_NAO_CONFIGURADO/);
  });
});
