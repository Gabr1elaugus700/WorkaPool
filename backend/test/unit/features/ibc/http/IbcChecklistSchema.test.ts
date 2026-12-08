import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { IbcChecklistHttpSchemas } from "../../../../../src/features/ibc/http/schemas/IbcChecklistSchema";

const itemId = "11111111-1111-4111-8111-111111111111";

const base = {
  nome: "Checklist Soda",
  notaMinimaCritico: 7,
  mediaMinima: 6,
  itensIds: [itemId],
};

describe("IbcChecklist HTTP momentos", () => {
  it("accepts an empty list and omits the field", () => {
    const vazio = IbcChecklistHttpSchemas.createChecklist.safeParse({ ...base, momentos: [] });
    const omitido = IbcChecklistHttpSchemas.createChecklist.safeParse(base);
    assert.equal(vazio.success, true);
    assert.equal(omitido.success, true);
    if (vazio.success) assert.deepEqual(vazio.data.momentos, []);
    if (omitido.success) assert.equal(omitido.data.momentos, undefined);
  });

  it("rejects an unknown moment and a duplicate", () => {
    const desconhecido = IbcChecklistHttpSchemas.updateChecklist.safeParse({
      momentos: ["SAIDA"],
    });
    const repetido = IbcChecklistHttpSchemas.updateChecklist.safeParse({
      momentos: ["CADASTRO", "CADASTRO"],
    });
    assert.equal(desconhecido.success, false);
    assert.equal(repetido.success, false);
  });
});
