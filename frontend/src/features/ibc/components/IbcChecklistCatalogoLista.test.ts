import assert from "node:assert/strict";
import { describe, it } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { IbcChecklistItemDTO } from "../types/ibcChecklist.types";
import IbcChecklistCatalogoLista from "./IbcChecklistCatalogoLista";

const base = (patch: Partial<IbcChecklistItemDTO>): IbcChecklistItemDTO => ({
  id: "1",
  descricao: "Item",
  tipo: "NUMERICO",
  critico: false,
  respostaEsperada: null,
  bloqueante: null,
  ativo: true,
  ...patch,
});

const render = (itens: IbcChecklistItemDTO[]) =>
  renderToStaticMarkup(
    React.createElement(IbcChecklistCatalogoLista, {
      itens,
      saving: false,
      onEdit: () => undefined,
      onToggleAtivo: () => undefined,
    }),
  );

describe("IbcChecklistCatalogoLista", () => {
  it("mostra estado vazio sem itens", () => {
    assert.match(render([]), /Nenhum item neste filtro\./);
  });

  it("distingue numérico crítico e sim/não na regra", () => {
    const html = render([
      base({ id: "n", descricao: "Base", critico: true }),
      base({
        id: "s",
        descricao: "Aterramento",
        tipo: "SIM_NAO",
        respostaEsperada: "SIM",
        bloqueante: true,
      }),
    ]);
    assert.match(html, /Numérico/);
    assert.match(html, /Sim\/não/);
    assert.match(html, /Crítico/);
    assert.match(html, /Esperado: Sim · Bloqueante: Sim/);
  });
});
