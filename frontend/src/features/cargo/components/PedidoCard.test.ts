import assert from "node:assert/strict";
import { describe, it } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DndContext } from "@dnd-kit/core";
import PedidoCard from "./PedidoCard";
import type { Pedido } from "../types/cargo.types";

function pedido(overrides?: Partial<Pedido>): Pedido {
  return {
    id: "p1",
    numPed: "311552",
    cliente: "BORGES E GARCIA LTDA",
    cidade: "Canoas",
    vendedor: "Ana Souza",
    codRep: 10,
    peso: 1200,
    precoFrete: 0,
    ...overrides,
  };
}

function renderCard(element: React.ReactElement) {
  return renderToStaticMarkup(React.createElement(DndContext, null, element));
}

describe("PedidoCard", () => {
  it("mostra o ícone de papel à esquerda do número do pedido", () => {
    const markup = renderCard(
      React.createElement(PedidoCard, {
        pedido: pedido(),
        codRepUsuarioLogado: 10,
      }),
    );

    assert.match(markup, /lucide-file-text/);
    assert.match(markup, /lucide-file-text[\s\S]*311552/);
    assert.doesNotMatch(markup, /311552[\s\S]*lucide-file-text/);
  });

  it("mostra o ícone de papel também no pedido de outro vendedor", () => {
    const markup = renderCard(
      React.createElement(PedidoCard, {
        pedido: pedido({ id: "p2", numPed: "305914", codRep: 20 }),
        codRepUsuarioLogado: 10,
      }),
    );

    assert.match(markup, /lucide-file-text/);
    assert.match(markup, /Canoas/);
    assert.doesNotMatch(markup, /305914/);
  });
});
