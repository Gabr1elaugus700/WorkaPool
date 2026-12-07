import assert from "node:assert/strict";
import { describe, it } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { IbcChecklistSummaryDTO } from "../types/ibcChecklist.types";
import IbcChecklistsSection from "./IbcChecklistsSection";
import IbcChecklistMomentosField from "./IbcChecklistMomentosField";

const checklist = (patch: Partial<IbcChecklistSummaryDTO>): IbcChecklistSummaryDTO => ({
  id: "c1",
  nome: "Estrutural",
  notaMinimaCritico: 7,
  mediaMinima: 6,
  ativo: true,
  momentos: [],
  createdAt: "2026-01-01T00:00:00.000Z",
  totalItens: 2,
  ...patch,
});

const renderLista = (checklists: IbcChecklistSummaryDTO[]) =>
  renderToStaticMarkup(
    React.createElement(IbcChecklistsSection, {
      checklists,
      catalogo: [],
      saving: false,
      onLoad: async () => {
        throw new Error("não usado");
      },
      onCreate: async () => undefined,
      onUpdate: async () => undefined,
    }),
  );

describe("lista de checklists de IBC", () => {
  it("mostra Avulso quando o checklist não tem momento", () => {
    const html = renderLista([checklist({ id: "a", nome: "Manual", momentos: [] })]);
    assert.match(html, /Manual/);
    assert.match(html, /Avulso/);
  });

  it("mostra uma etiqueta por momento", () => {
    const html = renderLista([
      checklist({ momentos: ["CONVERSAO", "ENTRADA_PATIO"] }),
    ]);
    assert.match(html, /Entrada no pátio/);
    assert.match(html, /Conversão \/ Mudança de produto/);
    assert.doesNotMatch(html, /Avulso/);
    assert.ok(html.indexOf("Entrada no pátio") < html.indexOf("Conversão / Mudança de produto"));
  });
});

describe("campo Executar em", () => {
  it("lista os quatro momentos, todos opcionais", () => {
    const html = renderToStaticMarkup(
      React.createElement(IbcChecklistMomentosField, {
        value: ["ENTRADA_PATIO"],
        onChange: () => undefined,
      }),
    );
    assert.match(html, /Executar em/);
    assert.match(html, /Entrada no pátio/);
    assert.match(html, /Saída de viagem/);
    assert.match(html, /Cadastro/);
    assert.match(html, /Conversão \/ Mudança de produto/);
    assert.match(html, /avulso/);
  });
});
