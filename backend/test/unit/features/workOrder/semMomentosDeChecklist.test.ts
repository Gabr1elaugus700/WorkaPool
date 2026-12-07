import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { semMomentosDeChecklist } from "../../../../src/features/workOrder/utils/semMomentosDeChecklist";

describe("semMomentosDeChecklist", () => {
  it("omits momentos from a vistoria model and from a list", () => {
    const modelo = semMomentosDeChecklist({
      id: "v1",
      nome: "Vistoria",
      momentos: ["ENTRADA_PATIO"],
      itens: [{ id: "i1" }],
    });
    assert.deepEqual(modelo, { id: "v1", nome: "Vistoria", itens: [{ id: "i1" }] });

    const lista = semMomentosDeChecklist([{ id: "v1", momentos: [] }]);
    assert.deepEqual(lista, [{ id: "v1" }]);
  });
});
