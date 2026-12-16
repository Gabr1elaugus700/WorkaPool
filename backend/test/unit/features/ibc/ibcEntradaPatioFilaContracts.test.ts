import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildOpenApiDocument } from "../../../../src/docs/openapi/buildOpenApi";
import { ibcPaths } from "../../../../src/docs/paths/ibc.paths";
import { entradaPatioChecklistContracts } from "../../../../src/features/ibc/contracts/entradaPatioChecklist.contracts";

const PATH = "/api/ibc/entradas-patio";

const filaSerializada = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    ibcId: "22222222-2222-4222-8222-222222222222",
    identificador: "HM-1",
    origem: "RETORNO",
    abertoEm: "2026-12-15T19:47:00.000Z",
    motivoInaptidao: "AGUARDANDO_INSPECAO",
    checklists: [
      {
        checklistModeloId: "33333333-3333-4333-8333-333333333333",
        nome: "Entrada",
        inspecionada: true,
      },
    ],
    escolha: "nenhuma",
    sugestaoChecklistModeloId: null,
    opcoesChecklist: [
      {
        checklistModeloId: "44444444-4444-4444-8444-444444444444",
        nome: "Outra entrada",
      },
    ],
  },
  {
    id: "55555555-5555-4555-8555-555555555555",
    ibcId: "66666666-6666-4666-8666-666666666666",
    identificador: "HM-2",
    origem: "TROCA",
    abertoEm: "2026-12-15T18:00:00.000Z",
    motivoInaptidao: null,
    checklists: [],
    escolha: "vincular",
    sugestaoChecklistModeloId: "77777777-7777-4777-8777-777777777777",
    opcoesChecklist: [
      {
        checklistModeloId: "77777777-7777-4777-8777-777777777777",
        nome: "Padrão",
      },
    ],
  },
];

function contratoGet() {
  return entradaPatioChecklistContracts.find((item) => item.method === "get" && item.path === PATH);
}

describe("contrato GET entradas no pátio", () => {
  it("aceita a fila serializada com opcoesChecklist mesmo quando a escolha é nenhuma", () => {
    const contract = contratoGet();
    assert.ok(contract, `GET ${PATH} sem contrato`);
    const schema = contract.responses["200"]?.schema;
    assert.ok(schema, "200 sem schema");

    const parsed = schema.safeParse(filaSerializada);
    assert.equal(parsed.success, true);

    const semOpcoes = filaSerializada.map((item) => ({ ...item }));
    delete semOpcoes[0]?.opcoesChecklist;
    assert.equal(schema.safeParse(semOpcoes).success, false);

    assert.match(contract.description ?? "", /ADMIN/);
    assert.match(contract.description ?? "", /ALMOX/);
    assert.match(contract.responses["403"]?.description ?? "", /IBC_ENTRADA_FORBIDDEN/);
    assert.ok(contract.responses["401"]);
    assert.ok(contract.responses["500"]);
  });

  it("publica o GET no OpenAPI do IBC com 401, 403 e 500", () => {
    const document = buildOpenApiDocument(ibcPaths) as {
      paths: Record<string, { get?: { responses: Record<string, { description?: string }> } }>;
      components: { schemas: Record<string, { type?: string; items?: { required?: string[]; properties?: Record<string, { enum?: string[] }> } }> };
    };
    const get = document.paths[PATH]?.get;
    assert.ok(get, `GET ${PATH} ausente do OpenAPI`);
    assert.ok(get.responses["200"]);
    assert.ok(get.responses["401"]);
    assert.match(get.responses["403"]?.description ?? "", /IBC_ENTRADA_FORBIDDEN/);
    assert.ok(get.responses["500"]);

    const fila = document.components.schemas.EntradaPatioFila;
    assert.equal(fila?.type, "array");
    const required = fila?.items?.required ?? [];
    assert.ok(required.includes("escolha"));
    assert.ok(required.includes("sugestaoChecklistModeloId"));
    assert.ok(required.includes("opcoesChecklist"));
    assert.deepEqual(fila?.items?.properties?.escolha?.enum, ["vincular", "substituir", "nenhuma"]);
  });
});
