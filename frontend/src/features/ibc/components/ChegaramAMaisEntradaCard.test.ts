import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ChegaramAMaisEntradaCard from "./ChegaramAMaisEntradaCard";

function markup(): string {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderToStaticMarkup(
    React.createElement(
      QueryClientProvider,
      { client },
      React.createElement(ChegaramAMaisEntradaCard, { cardId: "card-9", codCar: 384, ordem: 2 }),
    ),
  );
}

describe("ChegaramAMaisEntradaCard", () => {
  it("oferece cadastro de IBC novo com os campos da Gestão, sem pedir dívida", () => {
    const html = markup();
    assert.match(html, /Chegaram a mais/);
    assert.match(html, /Carga 384/);
    assert.match(html, /Sem identificador/);
    assert.match(html, /Card 3/);
    assert.match(html, /Data limite de uso/);
    assert.match(html, /Homologação/);
    assert.match(html, /Grupo/);
    assert.match(html, /Cadastrar IBC/);
    assert.doesNotMatch(html, /Stage de troca|Identificador|Inspecionar|Concluir entrada|Excedente/);
    assert.doesNotMatch(html, /dívida|qual abertura|fechar abertura/i);
  });
});
