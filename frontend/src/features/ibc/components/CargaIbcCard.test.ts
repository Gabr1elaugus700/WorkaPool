import assert from "node:assert/strict";
import { describe, it } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import CargaIbcCard from "./CargaIbcCard";
import type {
  CargaAguardandoEntradaListItemDTO,
  CargaEmViagemListItemDTO,
  CargaExpedicaoListItemDTO,
} from "../types/ibcExpedicao.types";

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

function itemEntrada(): CargaAguardandoEntradaListItemDTO {
  return {
    codCar: 384,
    destino: "Teste - Dezembro",
    situacao: "FECHADA",
    previsaoSaida: "2026-12-05T00:00:00.000Z",
    viagemFechadaEm: "2026-12-01T18:40:00.000Z",
    quantidadeIbcs: 1,
    entradas: [
      {
        id: "entrada-1",
        ibcId: "ibc-1",
        identificador: "HMH00008",
        origem: "RETORNO",
        abertoEm: "2026-12-01T19:00:00.000Z",
        motivoInaptidao: "AGUARDANDO_INSPECAO",
        checklists: [{ checklistModeloId: "ck-1", nome: "Entrada", inspecionada: false }],
        escolha: "nenhuma",
        sugestaoChecklistModeloId: null,
        opcoesChecklist: [],
      },
    ],
  };
}

function renderCard(element: React.ReactElement) {
  const client = new QueryClient();
  return renderToStaticMarkup(
    React.createElement(
      QueryClientProvider,
      { client },
      React.createElement(MemoryRouter, null, element),
    ),
  );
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

  it("lists returned containers for entrada without pedido rows", () => {
    const markup = renderCard(
      React.createElement(CargaIbcCard, { variant: "entrada", item: itemEntrada() }),
    );

    assert.match(markup, />Teste - Dezembro</);
    assert.match(markup, /Carga 384/);
    assert.match(markup, /Voltou /);
    assert.match(markup, /1 IBC/);
    assert.match(markup, /HMH00008/);
    assert.match(markup, /Retorno/);
    assert.match(markup, /Pendente/);
    assert.match(markup, /aria-label="Dar entrada"/);
    assert.doesNotMatch(markup, /Voltar para a viagem|Voltar para em viagem|Cancelar inspeção e entrada/);
    assert.doesNotMatch(markup, /pedido/);
    assert.doesNotMatch(markup, /#311552|#1021/);
    assert.doesNotMatch(markup, /BORGES E GARCIA|Cliente A/);
  });

  it("mostra cancelar inspeção e entrada só quando o cancelamento é permitido", () => {
    const markup = renderCard(
      React.createElement(CargaIbcCard, {
        variant: "entrada",
        item: itemEntrada(),
        podeCancelarInspecaoEntrada: true,
      }),
    );

    assert.match(markup, /aria-label="Cancelar inspeção e entrada"/);
    assert.match(markup, /border-amber-700/);
    assert.doesNotMatch(markup, /Voltar para em viagem/);
    assert.doesNotMatch(markup, /href="\/expedicao-ibc\/384\/fechar-viagem"/);
  });
});
