import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { vinculosAtivosParaInspecao } from "./vinculosAtivosParaInspecao";

const vinculos = [
  { checklistModeloId: "entrada", nome: "Entrada", ativo: true },
  { checklistModeloId: "avulso", nome: "Avulso", ativo: true },
  { checklistModeloId: "inativo", nome: "Inativo", ativo: false },
];

describe("vinculosAtivosParaInspecao", () => {
  it("keeps every active link for manual inspection", () => {
    assert.deepEqual(
      vinculosAtivosParaInspecao(vinculos).map((vinculo) => vinculo.checklistModeloId),
      ["entrada", "avulso"],
    );
  });

  it("keeps only the yard-entry models when the caller passes that set", () => {
    assert.deepEqual(
      vinculosAtivosParaInspecao(vinculos, ["entrada"]).map((vinculo) => vinculo.nome),
      ["Entrada"],
    );
    assert.deepEqual(vinculosAtivosParaInspecao(vinculos, []), []);
  });
});
