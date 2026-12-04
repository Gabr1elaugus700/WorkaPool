import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { filtrarCargasPorPedidoOuCliente } from "./filtrarCargasPorPedidoOuCliente.ts";

const pedidoSilva = { numPed: "306695", cliente: "José da Silva" };
const pedidoAtlas = { numPed: "307426", cliente: "Metalúrgica Atlas" };
const pedidoCampinas = { numPed: "311323", cliente: "Padaria Campinas" };

const cargaPoa = {
  id: "carga-poa",
  codCar: 120,
  destino: "Porto Alegre",
  pedidos: [pedidoSilva, pedidoAtlas],
};

const cargaCwb = {
  id: "carga-cwb",
  codCar: 88,
  destino: "Curitiba",
  pedidos: [pedidoCampinas],
};

describe("filtrarCargasPorPedidoOuCliente", () => {
  it("devolve as mesmas cargas quando o texto não restringe", () => {
    const cargas = [cargaPoa, cargaCwb];
    const resultado = filtrarCargasPorPedidoOuCliente(cargas, "   ");

    assert.equal(resultado.length, 2);
    assert.equal(resultado[0], cargaPoa);
    assert.equal(resultado[1], cargaCwb);
  });

  it("mostra a carga do número e só o pedido que combina", () => {
    const resultado = filtrarCargasPorPedidoOuCliente(
      [cargaPoa, cargaCwb],
      "306695",
    );

    assert.deepEqual(
      resultado.map((carga) => carga.codCar),
      [120],
    );
    assert.deepEqual(resultado[0]?.pedidos, [pedidoSilva]);
  });

  it("mostra a carga do nome do cliente", () => {
    const resultado = filtrarCargasPorPedidoOuCliente(
      [cargaPoa, cargaCwb],
      "campinas",
    );

    assert.deepEqual(
      resultado.map((carga) => carga.destino),
      ["Curitiba"],
    );
    assert.deepEqual(resultado[0]?.pedidos, [pedidoCampinas]);
  });

  it("não altera os pedidos da carga original", () => {
    filtrarCargasPorPedidoOuCliente([cargaPoa], "silva");

    assert.deepEqual(cargaPoa.pedidos, [pedidoSilva, pedidoAtlas]);
  });
});
