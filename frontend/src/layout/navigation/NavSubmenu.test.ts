import assert from "node:assert/strict";
import { describe, it } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { NavSubmenu } from "./NavSubmenu";
import { NAV_ITEMS } from "./navItems";
import { filterNavItems } from "./navItems.utils";

function gestaoItem(role: string) {
  const item = filterNavItems(NAV_ITEMS, role, "main").find((entry) => entry.to === "/gestao-ibc");
  if (!item) throw new Error("Gestão de IBC ausente na navegação");
  return item;
}

describe("NavSubmenu", () => {
  it("abre a lista da Gestão de IBC sob o item da navbar", () => {
    const html = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(NavSubmenu, {
          item: gestaoItem("ADMIN"),
          isActive: (path: string) => path === "/gestao-ibc/produtos",
        }),
      ),
    );

    assert.match(html, /Gestão de IBC/);
    assert.match(html, /<button[^>]*type="button"/);
    assert.match(html, /aria-haspopup="menu"/);
    assert.match(html, /aria-expanded="false"/);
    assert.match(html, /aria-label="Gestão de IBC"/);
    assert.match(html, /duration-200/);
    assert.doesNotMatch(html, /href="\/gestao-ibc"/);
    assert.match(html, /href="\/gestao-ibc\/containers"/);
    assert.match(html, /href="\/gestao-ibc\/produtos"/);
    assert.match(html, /href="\/gestao-ibc\/checklists"/);
    assert.match(html, /href="\/gestao-ibc\/conciliacao"/);
    assert.match(html, /Conciliação ERP/);
    assert.match(html, /aria-current="page"/);
  });

  it("omite Checklists para quem só consulta o parque", () => {
    const html = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(NavSubmenu, {
          item: gestaoItem("LOGISTICA"),
          isActive: (path: string) => path === "/gestao-ibc/containers",
        }),
      ),
    );

    assert.match(html, /Containers/);
    assert.match(html, /Produtos/);
    assert.match(html, /Conciliação ERP/);
    assert.doesNotMatch(html, /Checklists/);
  });
});
