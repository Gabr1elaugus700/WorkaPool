import { Carga } from '../entities/Carga';
import { PedidoStageRecord } from '../entities/PedidoStageRecord';
import { ICargoRepository } from '../repositories/ICargoRepository';
import { CargoRepository } from '../repositories/CargoRepository';
import { IPedidoStageRepository } from '../repositories/IPedidoStageRepository';
import { PedidoStageRepository } from '../repositories/PedidoStageRepository';
import { IPedidosRepository } from '../../pedidos/repositories/IPedidosRepository';
import { PedidosRepository } from '../../pedidos/repositories/PedidosRepository';
import { PedidoStageSnapshot } from '../../pedidos/types/PedidoStageSnapshot';

const CONFIRMED_SITPED = 1;
const STAGE_TIMEOUT_MS = 4 * 60 * 60 * 1000;

interface PedidoStageWatchdogServiceDependencies {
  pedidosRepository?: IPedidosRepository;
  cargoRepository?: Pick<ICargoRepository, 'updatePedidoCarga'>;
  stageRepository?: IPedidoStageRepository;
  now?: () => Date;
}

interface PedidoStageWatchdogResult {
  pedidosEmStage: number[];
  pedidosRemovidos: number[];
  pedidosPausados: number[];
  pedidosResetados: number[];
}

export class PedidoStageWatchdogService {
  private readonly pedidosRepository: IPedidosRepository;
  private readonly cargoRepository: Pick<ICargoRepository, 'updatePedidoCarga'>;
  private readonly stageRepository: IPedidoStageRepository;
  private readonly now: () => Date;

  constructor(dependencies: PedidoStageWatchdogServiceDependencies = {}) {
    const defaultPedidosRepository =
      dependencies.pedidosRepository ?? new PedidosRepository();

    this.pedidosRepository = defaultPedidosRepository;
    this.cargoRepository =
      dependencies.cargoRepository ?? new CargoRepository(defaultPedidosRepository);
    this.stageRepository =
      dependencies.stageRepository ?? new PedidoStageRepository();
    this.now = dependencies.now ?? (() => new Date());
  }

  async processarCarga(carga: Carga): Promise<PedidoStageWatchdogResult> {
    const snapshots = await this.pedidosRepository.getPedidosStageByCarga(
      carga.codCar,
    );
    const confirmedNumPedsSnapshot = this.getConfirmedNumPedsSnapshot(snapshots);
    const result: PedidoStageWatchdogResult = {
      pedidosEmStage: [],
      pedidosRemovidos: [],
      pedidosPausados: [],
      pedidosResetados: [],
    };

    for (const snapshot of snapshots) {
      const stage = await this.stageRepository.findActiveByPedidoCarga(
        snapshot.numPed,
        carga.codCar,
      );

      if (snapshot.sitPed === CONFIRMED_SITPED) {
        if (stage) {
          await this.processConfirmedTick(stage, snapshot, result);
        }
        continue;
      }

      const savedStage = await this.processOpenTick(
        carga,
        snapshot,
        confirmedNumPedsSnapshot,
        stage,
      );
      result.pedidosEmStage.push(snapshot.numPed);

      const shouldRemove = await this.shouldRemoveLink(
        snapshot,
        savedStage,
        stage === null,
      );
      if (shouldRemove) {
        await this.removeLinkIfNeeded(snapshot, result);
      }
    }

    return result;
  }

  private getConfirmedNumPedsSnapshot(
    snapshots: PedidoStageSnapshot[],
  ): number[] {
    return snapshots
      .filter((snapshot) => snapshot.sitPed === CONFIRMED_SITPED)
      .map((snapshot) => snapshot.numPed);
  }

  private async processOpenTick(
    carga: Carga,
    snapshot: PedidoStageSnapshot,
    confirmedNumPedsSnapshot: number[],
    stage: PedidoStageRecord | null,
  ): Promise<PedidoStageRecord> {
    const currentTime = this.now();

    if (!stage) {
      return this.stageRepository.save({
        numPed: snapshot.numPed,
        cargaId: carga.id,
        codCar: carga.codCar,
        stageStartedAt: currentTime,
        openAccumulatedMs: 0,
        observedPeso: snapshot.peso,
        savedPosCar: snapshot.posCar,
        confirmedNumPedsSnapshot,
        lastObservedSitPed: snapshot.sitPed,
        pausedAt: null,
      });
    }

    if (
      stage.stageStartedAt === null ||
      stage.lastObservedSitPed !== snapshot.sitPed
    ) {
      return this.stageRepository.save({
        numPed: stage.numPed,
        cargaId: stage.cargaId,
        codCar: stage.codCar,
        stageStartedAt: stage.stageStartedAt ?? currentTime,
        openAccumulatedMs: stage.openAccumulatedMs,
        observedPeso: stage.observedPeso,
        savedPosCar: stage.savedPosCar,
        confirmedNumPedsSnapshot: stage.confirmedNumPedsSnapshot,
        lastObservedSitPed: snapshot.sitPed,
        pausedAt: null,
      });
    }

    return stage;
  }

  private async processConfirmedTick(
    stage: PedidoStageRecord,
    snapshot: PedidoStageSnapshot,
    result: PedidoStageWatchdogResult,
  ): Promise<void> {
    if (stage.lastObservedSitPed === CONFIRMED_SITPED) {
      await this.stageRepository.save({
        numPed: stage.numPed,
        cargaId: stage.cargaId,
        codCar: stage.codCar,
        stageStartedAt: null,
        openAccumulatedMs: 0,
        observedPeso: stage.observedPeso,
        savedPosCar: stage.savedPosCar,
        confirmedNumPedsSnapshot: stage.confirmedNumPedsSnapshot,
        lastObservedSitPed: snapshot.sitPed,
        pausedAt: null,
      });
      result.pedidosResetados.push(snapshot.numPed);
      return;
    }

    const currentTime = this.now();
    const elapsedMs =
      stage.stageStartedAt === null
        ? 0
        : currentTime.getTime() - stage.stageStartedAt.getTime();

    await this.stageRepository.save({
      numPed: stage.numPed,
      cargaId: stage.cargaId,
      codCar: stage.codCar,
      stageStartedAt: null,
      openAccumulatedMs: stage.openAccumulatedMs + elapsedMs,
      observedPeso: stage.observedPeso,
      savedPosCar: stage.savedPosCar,
      confirmedNumPedsSnapshot: stage.confirmedNumPedsSnapshot,
      lastObservedSitPed: snapshot.sitPed,
      pausedAt: currentTime,
    });
    result.pedidosPausados.push(snapshot.numPed);
  }

  private async shouldRemoveLink(
    snapshot: PedidoStageSnapshot,
    stage: PedidoStageRecord,
    isFirstObservation: boolean,
  ): Promise<boolean> {
    const confirmedWeight = await this.pedidosRepository.getLastHistoricoPeso(
      snapshot.numPed,
    );
    const isGreaterThanConfirmed =
      confirmedWeight !== null && snapshot.peso > confirmedWeight.peso;
    const isGreaterThanStageEntry = snapshot.peso > stage.observedPeso;
    const elapsedMs =
      stage.stageStartedAt === null
        ? 0
        : this.now().getTime() - stage.stageStartedAt.getTime();
    const accumulatedMs = stage.openAccumulatedMs + elapsedMs;

    return (
      (isFirstObservation && isGreaterThanConfirmed) ||
      (!isFirstObservation && isGreaterThanStageEntry) ||
      accumulatedMs > STAGE_TIMEOUT_MS
    );
  }

  private async removeLinkIfNeeded(
    snapshot: PedidoStageSnapshot,
    result: PedidoStageWatchdogResult,
  ): Promise<void> {
    if (snapshot.codCar === 0) {
      return;
    }

    await this.cargoRepository.updatePedidoCarga(snapshot.numPed, 0, 0);
    result.pedidosRemovidos.push(snapshot.numPed);
  }
}
