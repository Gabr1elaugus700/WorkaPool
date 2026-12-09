import assert from "node:assert/strict";
import { describe, it } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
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
    assert.doesNotMatch(markup, /Stage de troca|Cadastrar|Identificador|Inspecionar|Concluir entrada|Excedente|Buscar venda/);
  });

  it("deixa apontar uma venda sem trocar o título do card", () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const markup = renderToStaticMarkup(
      React.createElement(
        QueryClientProvider,
        { client },
        React.createElement(ChegaramAMaisEntradaCard, {
          codCar: 384,
          ordem: 0,
          cardId: "card-1",
          podeApontar: true,
        }),
      ),
    );
    assert.match(markup, /Chegaram a mais/);
    assert.match(markup, /Buscar venda/);
    assert.match(markup, /Crédito de container do representante da saída/);
    assert.match(markup, /Não abre cadastro/);
    assert.doesNotMatch(markup, /Stage de troca|Cadastrar|Inspecionar|Concluir entrada/);
  });
});
