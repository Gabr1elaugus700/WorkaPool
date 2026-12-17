import assert from "node:assert/strict";
import { describe, it } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import PainelAberturasConteudo from "../components/PainelAberturasConteudo";
import type { AberturaPainel } from "../types/aberturaPainel.types";
import { controleIbcSections } from "./controleIbcSections";

const VAZIO: AberturaPainel = {
  cards: { total: 0, noPrazo: 0, atencao: 0, prazoVencido: 0 },
  clientes: [],
};

function htmlDoPainel(podeVerSaldo: boolean): string {
  return renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(PainelAberturasConteudo, {
        painel: VAZIO,
        podeVerSaldo,
        saldoTo: controleIbcSections.saldoTo,
      }),
    ),
  );
}

describe("controleIbcSections", () => {
  it("deixa o painel como única seção e o saldo fora das abas", () => {
    assert.deepEqual(
      controleIbcSections.tabs.map((tab) => [tab.id, tab.to, tab.label]),
      [["painel", "/controle-ibc", "Aberturas"]],
    );
    assert.equal(controleIbcSections.saldoTo, "/controle-ibc/saldo");
    const destinos: readonly string[] = controleIbcSections.tabs.map((tab) => tab.to);
    assert.equal(destinos.includes(controleIbcSections.saldoTo), false);
  });

  it("abre o painel para quem opera o Controle IBC", () => {
    for (const role of ["ADMIN", "ALMOX", "VENDAS", "LOGISTICA", "GERENTE_DPTO"]) {
      assert.deepEqual(controleIbcSections.resolve(role, "painel"), { status: "ok" });
    }
  });

  it("nega USER, MOTORISTA e anônimo", () => {
    for (const role of ["USER", "MOTORISTA", undefined]) {
      assert.deepEqual(controleIbcSections.resolve(role, "painel"), { status: "denied" });
    }
  });

  it("mostra zeros, avisa que ninguém está com container e abre o saldo num botão", () => {
    const html = htmlDoPainel(true);

    assert.doesNotMatch(html, /Avisos/);
    assert.doesNotMatch(html, /Empréstimos em atraso/);
    assert.match(html, /Total/);
    assert.match(html, /No prazo/);
    assert.match(html, /Atenção/);
    assert.match(html, /Prazo vencido/);
    assert.ok((html.match(/>0</g) ?? []).length >= 4);
    assert.match(html, /Nenhum container está com um cliente/);
    assert.match(html, /Quando um container ficar no cliente, a linha aparece aqui/);
    assert.match(html, /href="\/controle-ibc\/saldo"/);
  });

  it("não oferece o saldo a quem não lê essa tela", () => {
    const html = htmlDoPainel(false);
    assert.doesNotMatch(html, /href="\/controle-ibc\/saldo"/);
    assert.match(html, /Nenhum container está com um cliente/);
  });
});
