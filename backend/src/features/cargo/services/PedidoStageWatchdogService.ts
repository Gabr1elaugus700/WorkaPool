import { Carga } from '../entities/Carga';
import { ICargoRepository } from '../repositories/ICargoRepository';
import { CargoRepository } from '../repositories/CargoRepository';
import {
  IPedidoStageRepository,
  PedidoStageRecord,
  PedidoStageRepository,
  PedidoStageSaveInput,
} from '../repositories/PedidoStageRepository';
import {
  IPedidosRepository,
  PedidoStageSnapshot,
} from '../../pedidos/repositories/IPedidosRepository';
import { PedidosRepository } from '../../pedidos/repositories/PedidosRepository';

const CONFIRMED = 1;
const TIMEOUT_MS = 4 * 60 * 60 * 1000;

type Deps = {
  pedidosRepository?: IPedidosRepository;
  cargoRepository?: Pick<ICargoRepository, 'updatePedidoCarga'>;
  stageRepository?: IPedidoStageRepository;
  now?: () => Date;
};

type Result = {
  pedidosEmStage: number[];
  pedidosRemovidos: number[];
  pedidosPausados: number[];
  pedidosResetados: number[];
};

const patch = (base: PedidoStageSaveInput, next: Partial<PedidoStageSaveInput>): PedidoStageSaveInput => ({
  ...base,
  ...next,
  confirmedNumPedsSnapshot: next.confirmedNumPedsSnapshot ?? [...base.confirmedNumPedsSnapshot],
});

const elapsed = (stage: PedidoStageRecord, now: Date): number =>
  stage.stageStartedAt === null ? 0 : now.getTime() - stage.stageStartedAt.getTime();

export class PedidoStageWatchdogService {
  private readonly pedidos: IPedidosRepository;
  private readonly cargo: Pick<ICargoRepository, 'updatePedidoCarga'>;
  private readonly stages: IPedidoStageRepository;
  private readonly now: () => Date;

  constructor(deps: Deps = {}) {
    const pedidos = deps.pedidosRepository ?? new PedidosRepository();
    this.pedidos = pedidos;
    this.cargo = deps.cargoRepository ?? new CargoRepository(pedidos);
    this.stages = deps.stageRepository ?? new PedidoStageRepository();
    this.now = deps.now ?? (() => new Date());
  }

  async processarCarga(carga: Carga): Promise<Result> {
    const snapshots = await this.pedidos.getPedidosStageByCarga(carga.codCar);
    const confirmed = snapshots.filter((s) => s.sitPed === CONFIRMED).map((s) => s.numPed);
    const result: Result = { pedidosEmStage: [], pedidosRemovidos: [], pedidosPausados: [], pedidosResetados: [] };

    for (const snap of snapshots) {
      let stage = await this.stages.findActiveByPedidoCarga(snap.numPed, carga.codCar);
      if (snap.sitPed === CONFIRMED) {
        if (stage) await this.pauseOrReset(stage, snap, result);
        continue;
      }

      const first = stage === null;
      const now = this.now();
      if (!stage) {
        stage = await this.stages.save({
          numPed: snap.numPed, cargaId: carga.id, codCar: carga.codCar, stageStartedAt: now,
          openAccumulatedMs: 0, observedPeso: snap.peso, savedPosCar: snap.posCar,
          confirmedNumPedsSnapshot: confirmed, lastObservedSitPed: snap.sitPed, pausedAt: null,
        });
      } else if (stage.stageStartedAt === null || stage.lastObservedSitPed !== snap.sitPed) {
        stage = await this.stages.save(patch(stage, {
          stageStartedAt: stage.stageStartedAt ?? now, lastObservedSitPed: snap.sitPed, pausedAt: null,
        }));
      }

      result.pedidosEmStage.push(snap.numPed);
      const hist = await this.pedidos.getLastHistoricoPeso(snap.numPed);
      const unlink =
        (first && hist !== null && snap.peso > hist.peso) ||
        (!first && snap.peso > stage.observedPeso) ||
        stage.openAccumulatedMs + elapsed(stage, this.now()) > TIMEOUT_MS;
      if (unlink && snap.codCar !== 0) {
        await this.cargo.updatePedidoCarga(snap.numPed, 0, 0);
        result.pedidosRemovidos.push(snap.numPed);
      }
    }
    return result;
  }

  private async pauseOrReset(stage: PedidoStageRecord, snap: PedidoStageSnapshot, result: Result): Promise<void> {
    const now = this.now();
    if (stage.lastObservedSitPed === CONFIRMED) {
      await this.stages.save(patch(stage, {
        stageStartedAt: null, openAccumulatedMs: 0, lastObservedSitPed: snap.sitPed, pausedAt: null,
      }));
      result.pedidosResetados.push(snap.numPed);
      return;
    }
    await this.stages.save(patch(stage, {
      stageStartedAt: null,
      openAccumulatedMs: stage.openAccumulatedMs + elapsed(stage, now),
      lastObservedSitPed: snap.sitPed,
      pausedAt: now,
    }));
    result.pedidosPausados.push(snap.numPed);
  }
}
