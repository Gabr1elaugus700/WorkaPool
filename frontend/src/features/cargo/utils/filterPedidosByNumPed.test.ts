import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { filterPedidosByNumPed } from "./filterPedidosByNumPed.ts";

const pedidos = [
  { numPed: "306695" },
  { numPed: "307426" },
  { numPed: "311323" },
];

describe("filterPedidosByNumPed", () => {
  it("returns every pedido when the query has no digits", () => {
    assert.deepEqual(filterPedidosByNumPed(pedidos, ""), pedidos);
    assert.deepEqual(filterPedidosByNumPed(pedidos, "  abc "), pedidos);
  });

  it("keeps pedidos whose numPed contains the typed digits", () => {
    assert.deepEqual(filterPedidosByNumPed(pedidos, "306"), [
      { numPed: "306695" },
    ]);
    assert.deepEqual(filterPedidosByNumPed(pedidos, "307"), [
      { numPed: "307426" },
    ]);
  });

  it("ignores characters that are not digits", () => {
    assert.deepEqual(filterPedidosByNumPed(pedidos, "306-695"), [
      { numPed: "306695" },
    ]);
  });

  it("returns an empty list when no pedido matches", () => {
    assert.deepEqual(filterPedidosByNumPed(pedidos, "999"), []);
  });
});
