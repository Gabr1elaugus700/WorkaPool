import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { pedidoCombinaComBusca } from "./pedidoCombinaComBusca.ts";

const pedidos = [
  { numPed: "306695", cliente: "José da Silva" },
  { numPed: "307426", cliente: "Metalúrgica Atlas" },
  { numPed: "311323", cliente: "Transportes 311" },
];

describe("pedidoCombinaComBusca", () => {
  it("não restringe quando o texto está vazio ou só tem espaço", () => {
    for (const pedido of pedidos) {
      assert.equal(pedidoCombinaComBusca(pedido, ""), true);
      assert.equal(pedidoCombinaComBusca(pedido, "   "), true);
    }
  });

  it("casa o pedido cujo número contém os dígitos digitados", () => {
    assert.equal(pedidoCombinaComBusca(pedidos[0], "306"), true);
    assert.equal(pedidoCombinaComBusca(pedidos[1], "307"), true);
    assert.equal(pedidoCombinaComBusca(pedidos[2], "306"), false);
  });

  it("ignora pontuação no número do pedido", () => {
    assert.equal(pedidoCombinaComBusca(pedidos[0], "306-695"), true);
    assert.equal(pedidoCombinaComBusca(pedidos[1], "306-695"), false);
  });

  it("não casa número inexistente", () => {
    assert.equal(pedidoCombinaComBusca(pedidos[0], "999"), false);
  });

  it("casa o nome do cliente sem diferenciar maiúsculas nem acento", () => {
    assert.equal(pedidoCombinaComBusca(pedidos[0], "jose da silva"), true);
    assert.equal(pedidoCombinaComBusca(pedidos[0], "SILVA"), true);
    assert.equal(pedidoCombinaComBusca(pedidos[1], "metalurgica"), true);
  });

  it("aceita espaços a mais no nome do cliente", () => {
    assert.equal(pedidoCombinaComBusca(pedidos[0], "josé   da   silva"), true);
  });

  it("texto com letras não usa dígitos soltos para achar outro pedido", () => {
    assert.equal(pedidoCombinaComBusca(pedidos[2], "Atlas 311"), false);
    assert.equal(pedidoCombinaComBusca(pedidos[1], "Atlas 311"), false);
    assert.equal(pedidoCombinaComBusca(pedidos[1], "Atlas"), true);
  });

  it("letras que não estão no nome não devolvem a lista inteira", () => {
    for (const pedido of pedidos) {
      assert.equal(pedidoCombinaComBusca(pedido, "abc"), false);
    }
  });

  it("número também casa quando o nome do cliente contém esses dígitos", () => {
    assert.equal(pedidoCombinaComBusca(pedidos[2], "311"), true);
  });
});
