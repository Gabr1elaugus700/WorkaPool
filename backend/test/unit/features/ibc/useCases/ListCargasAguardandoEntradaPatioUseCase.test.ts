import { describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import { Role } from "@prisma/client";
import { ListCargasAguardandoEntradaPatioUseCase } from "../../../../../src/features/ibc/useCases/ListCargasAguardandoEntradaPatio.use-case";
import { CargaAguardandoEntrada } from "../../../../../src/features/ibc/types/IbcExpedicao.types";
import { EntradaPatioFilaItem } from "../../../../../src/features/ibc/types/IbcEntradaPatio.types";

function carga(overrides: Partial<CargaAguardandoEntrada> = {}): CargaAguardandoEntrada {
  return {
    id: "carga-1",
    codCar: 384,
    destino: "Teste - Dezembro",
    situacao: "FECHADA",
    previsaoSaida: new Date("2026-12-05T00:00:00.000Z"),
    viagemFechadaEm: new Date("2026-12-01T18:40:00.000Z"),
    ibcIdsPendentes: ["ibc-1"],
    ...overrides,
  };
}

function entrada(ibcId: string, identificador: string): EntradaPatioFilaItem {
  return {
    id: `entrada-${ibcId}`,
    ibcId,
    identificador,
    origem: "RETORNO",
    abertoEm: new Date("2026-12-01T19:00:00.000Z"),
    motivoInaptidao: "AGUARDANDO_INSPECAO",
    checklists: [],
  };
}

describe("ListCargasAguardandoEntradaPatioUseCase", () => {
  it("devolve a carga com as entradas pendentes dos IBCs dela", async () => {
    const useCase = new ListCargasAguardandoEntradaPatioUseCase(
      { listCargasAguardandoEntrada: mock.fn(async () => [carga()]) },
      { listPendentes: mock.fn(async () => [entrada("ibc-1", "HMH00008"), entrada("ibc-9", "H009")]) },
    );

    const result = await useCase.execute(Role.ALMOX);
    assert.equal(result.cargas.length, 1);
    assert.equal(result.cargas[0]?.codCar, 384);
    assert.equal(result.cargas[0]?.quantidadeIbcs, 1);
    assert.equal(result.cargas[0]?.destino, "Teste - Dezembro");
    assert.deepEqual(
      result.cargas[0]?.entradas.map((item) => item.identificador),
      ["HMH00008"],
    );
    assert.equal("quantidadePedidos" in (result.cargas[0] ?? {}), false);
    assert.equal("clientes" in (result.cargas[0] ?? {}), false);
    assert.equal("linhas" in (result.cargas[0] ?? {}), false);
  });

  it("omite carga cuja entrada pendente não está mais na fila", async () => {
    const useCase = new ListCargasAguardandoEntradaPatioUseCase(
      { listCargasAguardandoEntrada: mock.fn(async () => [carga({ ibcIdsPendentes: ["ibc-ausente"] })]) },
      { listPendentes: mock.fn(async () => []) },
    );

    const result = await useCase.execute(Role.ADMIN);
    assert.deepEqual(result.cargas, []);
  });
});
