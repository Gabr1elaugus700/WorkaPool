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

const cargaNova = {
  id: "carga-nova",
  codCar: 201,
  destino: "São Paulo",
  pedidos: [] as { numPed: string; cliente: string }[],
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

  it("mantém a carga recém-criada, sem pedidos, quando a busca não restringe", () => {
    for (const texto of ["", "   ", "---"]) {
      const resultado = filtrarCargasPorPedidoOuCliente(
        [cargaNova, cargaPoa],
        texto,
      );

      assert.deepEqual(
        resultado.map((carga) => carga.codCar),
        [201, 120],
        `texto ${JSON.stringify(texto)}`,
      );
      assert.equal(resultado[0], cargaNova);
    }
  });

  it("esconde a carga sem pedidos quando há número ou nome na busca", () => {
    for (const texto of ["306695", "silva"]) {
      const resultado = filtrarCargasPorPedidoOuCliente(
        [cargaNova, cargaPoa],
        texto,
      );

      assert.deepEqual(
        resultado.map((carga) => carga.codCar),
        [120],
        `texto ${JSON.stringify(texto)}`,
      );
    }
  });
});
