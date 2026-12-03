import assert from "node:assert/strict";
import { describe, it } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import SaldoIbcPainel from "./SaldoIbcPainel";
import type { SaldoVendedorIbc } from "../types/saldoIbc.types";

const vendedor: SaldoVendedorIbc = {
  codRep: 15,
  saldo: 2,
  clientes: [{
    codCli: "C",
    cliente: "Gama",
    saldo: 2,
    dividasEmAberto: [{
      ibcId: "11111111-1111-1111-1111-111111111111",
      identificador: "H1",
      numPed: "20",
      codCar: 202,
      expedicaoIbcId: "exp-1",
    }],
  }],
};

describe("SaldoIbcPainel", () => {
  it("mostra o vendedor, o cliente e esconde o ajuste de quem só lê", () => {
    const html = renderToStaticMarkup(React.createElement(SaldoIbcPainel, {
      vendedores: [vendedor, { codRep: null, saldo: 1, clientes: [] }],
      podeAjustar: false,
      enviando: false,
      erro: null,
      onRegistrar: () => undefined,
    }));
    assert.match(html, /Representante 15/);
    assert.match(html, /Sem representante/);
    assert.match(html, /Gama/);
    assert.match(html, /H1/);
    assert.doesNotMatch(html, /Registrar crédito|Abater|Lançar ajuste/);
  });

  it("oferece crédito, abatimento e ajuste para quem pode lançar", () => {
    const html = renderToStaticMarkup(React.createElement(SaldoIbcPainel, {
      vendedores: [vendedor],
      podeAjustar: true,
      enviando: false,
      erro: "Informe o motivo do lançamento",
      onRegistrar: () => undefined,
    }));
    assert.match(html, /Registrar crédito/);
    assert.match(html, /Abater/);
    assert.match(html, /Lançar ajuste/);
    assert.match(html, /Informe o motivo do lançamento/);
  });
});
