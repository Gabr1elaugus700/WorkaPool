import assert from "node:assert/strict";
import { describe, it } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ChegaramAMaisEntradaCard from "./ChegaramAMaisEntradaCard";

describe("ChegaramAMaisEntradaCard", () => {
  it("mostra o card anônimo desta carga sem stage, identificador ou cadastro", () => {
    const markup = renderToStaticMarkup(
      React.createElement(ChegaramAMaisEntradaCard, { cardId: "card-1", codCar: 384, ordem: 2 }),
    );
    assert.match(markup, /Chegaram a mais/);
    assert.match(markup, /Carga 384/);
    assert.match(markup, /Sem identificador/);
    assert.match(markup, /Card 3/);
    assert.doesNotMatch(markup, /Stage de troca|Cadastrar|Identificador|Inspecionar|Concluir entrada|Excedente/);
  });
});
