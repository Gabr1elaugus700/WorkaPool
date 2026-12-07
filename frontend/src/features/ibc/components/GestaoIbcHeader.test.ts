import assert from "node:assert/strict";
import { describe, it } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import GestaoIbcHeader from "./GestaoIbcHeader";

describe("GestaoIbcHeader", () => {
  it("mostra o título da gestão sem a barra de seções", () => {
    const markup = renderToStaticMarkup(
      React.createElement(MemoryRouter, null, React.createElement(GestaoIbcHeader)),
    );
    assert.match(markup, /Gestão de IBC/);
    assert.doesNotMatch(markup, /href="\/gestao-ibc\//);
    assert.doesNotMatch(markup, /Containers|Produtos|Checklists|Conciliação ERP/);
  });
});
