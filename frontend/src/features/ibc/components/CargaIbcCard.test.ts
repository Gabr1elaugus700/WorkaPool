import assert from "node:assert/strict";
import { describe, it } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import CargaIbcCard from "./CargaIbcCard";
import type { CargaEmViagemListItemDTO, CargaExpedicaoListItemDTO } from "../types/ibcExpedicao.types";

function itemAguardando(overrides?: Partial<CargaExpedicaoListItemDTO>): CargaExpedicaoListItemDTO {
  return {
    id: "c1",
    codCar: 383,
    destino: "Teste IBC",
    previsaoSaida: "2026-11-20",
    quantidadeAlocada: 0,
    quantidadeEsperadaTotal: 1,
    temExpedicao: false,
    podeFecharExpedicao: false,
    situacao: "FECHADA",
    quantidadePedidos: 1,
    clientes: [{ cliente: "Cliente A", codCli: "1" }],
    linhas: [{ numPed: "1021", cliente: "Cliente A", quantidadeIbcs: 1, vendedor: "Carlos Lima" }],
    ...overrides,
  };
}

function itemEmViagem(): CargaEmViagemListItemDTO {
  return {
    codCar: 383,
    destino: "Teste IBC",
    situacao: "FECHADA",
    previsaoSaida: "2026-11-20",
    fechadoEm: "2026-11-15T14:00:00.000Z",
    quantidadePedidos: 1,
    quantidadeIbcs: 1,
    quantidadeIbcsEmViagem: 1,
    clientes: [{ cliente: "Cliente A", codCli: "1" }],
    linhas: [{ numPed: "1021", cliente: "Cliente A", quantidadeIbcs: 1, vendedor: null }],
  };
}

function renderCard(element: React.ReactElement) {
  return renderToStaticMarkup(React.createElement(MemoryRouter, null, element));
}

describe("CargaIbcCard", () => {
  it("shows destino, carga, meta badges and pedido rows for aguardando", () => {
    const markup = renderCard(
      React.createElement(CargaIbcCard, { variant: "aguardando", item: itemAguardando() }),
    );

    assert.match(markup, />Teste IBC</);
    assert.match(markup, /Carga 383/);
    assert.match(markup, />20\/11\/2026</);
    assert.match(markup, /1 pedido/);
    assert.match(markup, /1 IBC/);
    assert.match(markup, /#1021/);
    assert.match(markup, /Cliente A/);
    assert.match(markup, /Carlos Lima/);
    assert.match(markup, /aria-label="Em viagem"/);
    assert.doesNotMatch(markup, /08:00/);
  });

  it("formats previsão without time when API sends datetime", () => {
    const markup = renderCard(
      React.createElement(CargaIbcCard, {
        variant: "aguardando",
        item: itemAguardando({ previsaoSaida: "2026-11-20T08:00:00.000Z" }),
      }),
    );

    assert.match(markup, />20\/11\/2026</);
    assert.doesNotMatch(markup, /08:00/);
  });

  it("shows compact next-step, print report and paper icon for em-viagem", () => {
    const markup = renderCard(
      React.createElement(CargaIbcCard, { variant: "em-viagem", item: itemEmViagem() }),
    );

    assert.match(markup, />Teste IBC</);
    assert.match(markup, /Saiu /);
    assert.match(markup, /aria-label="Voltar para preparação"/);
    assert.match(markup, /aria-label="Entrada no pátio"/);
    assert.match(markup, /aria-label="Reimprimir relatório de viagem"/);
    assert.match(
      markup,
      /aria-label="Voltar para preparação"[\s\S]*aria-label="Reimprimir relatório de viagem"[\s\S]*aria-label="Entrada no pátio"/,
    );
    assert.match(markup, /#1021/);
    assert.match(markup, /Cliente A/);
    assert.doesNotMatch(markup, /Ver detalhe/);
  });
});