import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ChegaramAMaisEntradaCard from "./ChegaramAMaisEntradaCard";

function markup(props: { cardId: string; codCar: number; ordem: number; podeApontar?: boolean }): string {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderToStaticMarkup(
    React.createElement(
      QueryClientProvider,
      { client },
      React.createElement(ChegaramAMaisEntradaCard, props),
    ),
  );
}

describe("ChegaramAMaisEntradaCard", () => {
  it("oferece cadastro de IBC novo com os campos da Gestão, sem pedir dívida", () => {
    const html = markup({ cardId: "card-9", codCar: 384, ordem: 2 });
    assert.match(html, /Chegaram a mais/);
    assert.match(html, /Carga 384/);
    assert.match(html, /Sem identificador/);
    assert.match(html, /Card 3/);
    assert.match(html, /Data limite de uso/);
    assert.match(html, /Homologação/);
    assert.match(html, /Grupo/);
    assert.match(html, /Cadastrar IBC/);
    assert.doesNotMatch(html, /Stage de troca|Identificador|Inspecionar|Concluir entrada|Excedente|Buscar venda|Abertura em aberto/);
    assert.doesNotMatch(html, /dívida|qual abertura|fechar abertura/i);
  });

  it("deixa apontar abertura e venda sem trocar o título do card", () => {
    const html = markup({ codCar: 384, ordem: 0, cardId: "card-1", podeApontar: true });
    assert.match(html, /Chegaram a mais/);
    assert.match(html, /Abertura em aberto/);
    assert.match(html, /Buscar venda/);
    assert.match(html, /Crédito de container do representante da saída/);
    assert.match(html, /Não abre cadastro/);
    assert.match(html, /Data limite de uso/);
    assert.match(html, /Cadastrar IBC/);
    assert.doesNotMatch(html, /Stage de troca|Inspecionar|Concluir entrada/);
  });
});
