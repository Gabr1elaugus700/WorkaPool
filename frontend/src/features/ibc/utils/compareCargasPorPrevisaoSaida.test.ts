import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { compareCargasPorPrevisaoSaida } from "./compareCargasPorPrevisaoSaida";

describe("compareCargasPorPrevisaoSaida", () => {
  it("coloca a saída mais próxima primeiro", () => {
    const cargas = [
      { codCar: 10, previsaoSaida: "2026-12-20" },
      { codCar: 2, previsaoSaida: "2026-12-05T08:00:00.000Z" },
      { codCar: 9, previsaoSaida: "2026-12-05" },
    ].sort(compareCargasPorPrevisaoSaida);

    assert.deepEqual(
      cargas.map((carga) => carga.codCar),
      [2, 9, 10],
    );
  });
});
