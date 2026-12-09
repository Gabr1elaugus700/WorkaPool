import assert from "node:assert/strict";
import { describe, it } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ApontarAberturaChegaramAMais from "./ApontarAberturaChegaramAMais";

describe("ApontarAberturaChegaramAMais", () => {
  it("oferece a busca da abertura sem cadastro nem inspeção", () => {
    const markup = renderToStaticMarkup(
      React.createElement(
        QueryClientProvider,
        { client: new QueryClient({ defaultOptions: { queries: { retry: false } } }) },
        React.createElement(ApontarAberturaChegaramAMais, { cardId: "card-1" }),
      ),
    );
    assert.match(markup, /Abertura em aberto/);
    assert.match(markup, /Código do container/);
    assert.match(markup, /Buscar/);
    assert.doesNotMatch(markup, /Cadastrar|Stage de troca|Inspecionar|Concluir entrada/);
  });
});
