import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { IbcChecklistItemDTO } from "../types/ibcChecklist.types";
import { filterIbcChecklistCatalogo } from "./filterIbcChecklistCatalogo";

const item = (patch: Partial<IbcChecklistItemDTO>): IbcChecklistItemDTO => ({
  id: patch.id ?? "1",
  descricao: patch.descricao ?? "Item",
  tipo: patch.tipo ?? "NUMERICO",
  critico: patch.critico ?? false,
  respostaEsperada: patch.respostaEsperada ?? null,
  bloqueante: patch.bloqueante ?? null,
  ativo: patch.ativo ?? true,
});

const catalogo = [
  item({ id: "a", descricao: "Aterramento", tipo: "SIM_NAO" }),
  item({ id: "b", descricao: "Base de Madeira", tipo: "NUMERICO", critico: true }),
  item({ id: "c", descricao: "Tampa", tipo: "NUMERICO", ativo: false }),
];

describe("filterIbcChecklistCatalogo", () => {
  it("filtra por texto na descrição", () => {
    const result = filterIbcChecklistCatalogo(catalogo, {
      query: "base",
      tipo: "TODOS",
      somenteAtivos: false,
    });
    assert.deepEqual(
      result.map((row) => row.id),
      ["b"],
    );
  });

  it("filtra por tipo", () => {
    const result = filterIbcChecklistCatalogo(catalogo, {
      query: "",
      tipo: "SIM_NAO",
      somenteAtivos: false,
    });
    assert.deepEqual(
      result.map((row) => row.id),
      ["a"],
    );
  });

  it("omite inativos quando somenteAtivos", () => {
    const result = filterIbcChecklistCatalogo(catalogo, {
      query: "",
      tipo: "TODOS",
      somenteAtivos: true,
    });
    assert.deepEqual(
      result.map((row) => row.id),
      ["a", "b"],
    );
  });
});
