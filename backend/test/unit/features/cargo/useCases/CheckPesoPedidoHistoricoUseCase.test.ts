import assert from "node:assert/strict";
import { describe, it, mock } from "node:test";
import { Carga, SituacaoCarga } from "../../../../../src/features/cargo/entities/Carga";
import { ICargoRepository } from "../../../../../src/features/cargo/repositories/ICargoRepository";
import { CargaProcessor } from "../../../../../src/features/cargo/services/CargaProcessor";
import { PedidoStageWatchdogService } from "../../../../../src/features/cargo/services/PedidoStageWatchdogService";
import { PesoCargaCalculator } from "../../../../../src/features/cargo/services/PesoCargaCalculator";
import { CheckPesoPedidoHistoricoUseCase } from "../../../../../src/features/cargo/useCases/CheckPesoPedidoHistorico.use-case";

const buildCarga = (codCar: number, situacao: SituacaoCarga): Carga =>
  new Carga({
    id: `carga-${codCar}`,
    codCar,
    destino: "Blumenau",
    pesoMaximo: 1000,
    previsaoSaida: new Date("2026-08-20T10:00:00.000Z"),
    situacao,
  });

describe("CheckPesoPedidoHistoricoUseCase", () => {
  it("WDOG-19 avalia cargas ABERTA e SOLICITADA no ciclo do watchdog", async () => {
    const cargas = [
      buildCarga(10, SituacaoCarga.ABERTA),
      buildCarga(20, SituacaoCarga.SOLICITADA),
      buildCarga(30, SituacaoCarga.FECHADA),
    ];
    const getCargas = mock.fn(async (situacao?: SituacaoCarga) =>
      cargas.filter((carga) => situacao == null || carga.situacao === situacao),
    );
    const processarCarga = mock.fn(async (_carga: Carga) => ({
      pedidosEmStage: [],
      pedidosRemovidos: [],
      pedidosPausados: [],
      pedidosResetados: [],
    }));
    const processarMudancasPesoPedidos = mock.fn(async (_carga: Carga) => ({
      pedidosRemovidos: [],
      pedidosReposicionados: [],
      pedidosSemHistorico: [],
    }));
    const calculaPesoDisponivel = mock.fn(async (_carga: Carga) => 1000);
    const useCase = new CheckPesoPedidoHistoricoUseCase({
      cargoRepository: { getCargas } as unknown as ICargoRepository,
      pedidoStageWatchdogService: { processarCarga } as unknown as PedidoStageWatchdogService,
      cargaProcessor: { processarMudancasPesoPedidos } as unknown as CargaProcessor,
      pesoCargaCalculator: { calculaPesoDisponivel } as unknown as PesoCargaCalculator,
    });

    const result = await useCase.execute();

    assert.deepStrictEqual(result.map((carga) => carga.codCar), [10, 20]);
    assert.deepStrictEqual(
      getCargas.mock.calls.map((call) => call.arguments[0]),
      [SituacaoCarga.ABERTA, SituacaoCarga.SOLICITADA],
    );
    assert.deepStrictEqual(
      processarCarga.mock.calls.map((call) => call.arguments[0].codCar),
      [10, 20],
    );
  });
});
