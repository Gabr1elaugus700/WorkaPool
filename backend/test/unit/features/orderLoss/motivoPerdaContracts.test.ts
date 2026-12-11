import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildOpenApiDocument } from "../../../../src/docs/openapi/buildOpenApi";
import { motivoPerdaContracts } from "../../../../src/features/orderLoss/contracts/motivoPerda.contracts";

type OpenApiOperation = {
  responses: Record<string, { description: string }>;
  requestBody?: unknown;
  security?: Array<Record<string, string[]>>;
};

const document = buildOpenApiDocument(motivoPerdaContracts);

function operation(path: string, method: "get" | "post" | "patch" | "delete"): OpenApiOperation {
  const pathItem = document.paths[path];
  assert.ok(pathItem, `path ${path} ausente do OpenAPI`);
  const found = pathItem[method];
  assert.ok(found, `${method.toUpperCase()} ${path} ausente`);
  return found as OpenApiOperation;
}

describe("contrato OpenAPI do cadastro de Motivo de Perda", () => {
  it("documenta listagem, cadastro, edição e exclusão", () => {
    const list = operation("/api/motivos-perda", "get");
    const create = operation("/api/motivos-perda", "post");
    const update = operation("/api/motivos-perda/{id}", "patch");
    const remove = operation("/api/motivos-perda/{id}", "delete");

    assert.deepEqual(Object.keys(list.responses).sort(), ["200", "401", "500"]);
    assert.deepEqual(Object.keys(create.responses).sort(), ["201", "400", "401", "403", "409", "500"]);
    assert.deepEqual(Object.keys(update.responses).sort(), ["200", "400", "401", "403", "404", "409", "500"]);
    assert.deepEqual(Object.keys(remove.responses).sort(), ["204", "400", "401", "403", "404", "500"]);
    assert.ok(create.requestBody);
    assert.ok(update.requestBody);
    assert.deepEqual(create.security, [{ bearerAuth: [] }]);
    assert.deepEqual(remove.security, [{ bearerAuth: [] }]);
  });
});
