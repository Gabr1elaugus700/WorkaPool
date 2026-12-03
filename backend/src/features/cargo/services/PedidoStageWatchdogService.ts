import { Role } from '@prisma/client';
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
import { cargoCapacityWeight } from './cargoCapacityWeight';
import {
  LogMovimentacaoCargaRepository,
  type AppendLogMovimentacaoCargaInput,
  type ILogMovimentacaoCargaRepository,
} from '../repositories/LogMovimentacaoCargaRepository';

const CONFIRMED = 1;
const TIMEOUT_MS = 4 * 60 * 60 * 1000;

type Deps = {
  pedidosRepository?: IPedidosRepository;
  cargoRepository?: Pick<ICargoRepository, 'updatePedidoCarga'>;
  stageRepository?: IPedidoStageRepository;
  logMovimentacaoRepository?: ILogMovimentacaoCargaRepository;
  now?: () => Date;
};

type QuemFechouCarga = {
  usuarioId: string;
  role: Role | null;
};

function atorDoFechamento(quemFechou: QuemFechouCarga | undefined):
  | { origem: 'WATCHDOG'; usuarioId: string; role: Role }
  | { origem: 'WATCHDOG'; usuarioId: null; role: null } {
  if (quemFechou?.role) {
    return {
      origem: 'WATCHDOG',
      usuarioId: quemFechou.usuarioId,
      role: quemFechou.role,
    };
  }
  return {
    origem: 'WATCHDOG',
    usuarioId: null,
    role: null,
  };
}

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

type DecisaoDeStage = {
  codCar: number;
  numPed: number;
  motivo: AppendLogMovimentacaoCargaInput['motivo'];
  sitpedAntes: number | null;
  sitpedAgora: number | null;
  pesoConfirmado: number | null;
  pesoObservado: number | null;
  posCarAntes: number | null;
  posCarAgora: number | null;
};

type RetornoConfirmado = {
  posCarDepois: number | null;
  pesoConfirmado: number | null | undefined;
};

export class PedidoStageWatchdogService {
  private readonly pedidos: IPedidosRepository;
  private readonly cargo: Pick<ICargoRepository, 'updatePedidoCarga'>;
  private readonly stages: IPedidoStageRepository;
  private readonly movimentos: ILogMovimentacaoCargaRepository;
  private readonly now: () => Date;

  constructor(deps: Deps = {}) {
    const pedidos = deps.pedidosRepository ?? new PedidosRepository();
    this.pedidos = pedidos;
    this.cargo = deps.cargoRepository ?? new CargoRepository(pedidos);
    this.stages = deps.stageRepository ?? new PedidoStageRepository();
    this.movimentos = deps.logMovimentacaoRepository ?? new LogMovimentacaoCargaRepository();
    this.now = deps.now ?? (() => new Date());
  }

  async processarCarga(carga: Carga): Promise<Result> {
    const snapshots = await this.pedidos.getPedidosStageByCarga(carga.codCar);
    const confirmedSnapshots = snapshots.filter((s) => s.sitPed === CONFIRMED);
    const confirmed = confirmedSnapshots.map((s) => s.numPed);
    const result: Result = { pedidosEmStage: [], pedidosRemovidos: [], pedidosPausados: [], pedidosResetados: [] };

    for (const snap of snapshots) {
      let stage = await this.stages.findActiveByPedidoCarga(snap.numPed, carga.codCar);
      if (snap.sitPed === CONFIRMED) {
        if (stage) {
          const retorno = await this.reconcileConfirmedReturn(carga, stage, snap, confirmedSnapshots, result);
          await this.pauseOrReset(carga, stage, snap, result, retorno);
        }
        continue;
      }

      const sitpedAntes = stage?.lastObservedSitPed ?? null;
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
      const pesoConfirmado = hist?.peso ?? null;
      if (first) {
        await this.registrar(this.montarDecisao(
          carga, snap, 'ENTROU_EM_STAGE', sitpedAntes, pesoConfirmado, snap.posCar, snap.posCar,
        ));
      }
      const saiuPorPesoAberto =
        (first && hist !== null && snap.peso > hist.peso) ||
        (!first && snap.peso > stage.observedPeso);
      const unlink =
        saiuPorPesoAberto ||
        stage.openAccumulatedMs + elapsed(stage, this.now()) > TIMEOUT_MS;
      if (unlink && snap.codCar !== 0) {
        await this.cargo.updatePedidoCarga(snap.numPed, 0, 0);
        await this.registrar(this.montarDecisao(
          carga,
          snap,
          saiuPorPesoAberto ? 'SAIU_POR_PESO_ABERTO' : 'SAIU_POR_TEMPO',
          sitpedAntes,
          pesoConfirmado,
          snap.posCar,
          0,
        ));
        result.pedidosRemovidos.push(snap.numPed);
      }
    }
    return result;
  }

  async processarFechamento(carga: Carga, quemFechou?: QuemFechouCarga): Promise<Result> {
    const snapshots = await this.pedidos.getPedidosStageByCarga(carga.codCar);
    const result: Result = { pedidosEmStage: [], pedidosRemovidos: [], pedidosPausados: [], pedidosResetados: [] };

    for (const snap of snapshots) {
      if (snap.sitPed === CONFIRMED) continue;

      result.pedidosEmStage.push(snap.numPed);
      if (snap.codCar === 0) continue;

      const hist = await this.pedidos.getLastHistoricoPeso(snap.numPed);
      await this.cargo.updatePedidoCarga(snap.numPed, 0, 0);
      await this.movimentos.append({
        codCar: carga.codCar,
        numPed: snap.numPed,
        ocorridoEm: this.now(),
        motivo: 'SAIU_NO_FECHAMENTO',
        sitpedAntes: snap.sitPed,
        sitpedAgora: snap.sitPed,
        pesoConfirmado: hist?.peso ?? null,
        pesoObservado: snap.peso,
        posCarAntes: snap.posCar,
        posCarAgora: 0,
        codCarDestino: null,
        ...atorDoFechamento(quemFechou),
      });
      result.pedidosRemovidos.push(snap.numPed);
    }

    return result;
  }

  private async reconcileConfirmedReturn(
    carga: Carga,
    stage: PedidoStageRecord,
    snap: PedidoStageSnapshot,
    confirmedSnapshots: PedidoStageSnapshot[],
    result: Result,
  ): Promise<RetornoConfirmado> {
    if (stage.lastObservedSitPed === CONFIRMED) {
      return { posCarDepois: null, pesoConfirmado: undefined };
    }

    const otherConfirmed = confirmedSnapshots.filter((item) => item.numPed !== snap.numPed);
    const pesoOcupado = cargoCapacityWeight.occupiedFromPedidos(otherConfirmed);
    const hist = await this.pedidos.getLastHistoricoPeso(snap.numPed);
    const pesoConfirmado = hist?.peso ?? null;
    if (pesoOcupado + snap.peso > carga.pesoMaximo) {
      await this.cargo.updatePedidoCarga(snap.numPed, 0, 0);
      await this.registrar(this.montarDecisao(
        carga, snap, 'SAIU_POR_CAPACIDADE', stage.lastObservedSitPed, pesoConfirmado, snap.posCar, 0,
      ));
      result.pedidosRemovidos.push(snap.numPed);
      return { posCarDepois: 0, pesoConfirmado };
    }

    const confirmedPeso = pesoConfirmado ?? stage.observedPeso;
    const samePeso = snap.peso === confirmedPeso;
    const hasNewConfirmed = otherConfirmed.some(
      (item) => !stage.confirmedNumPedsSnapshot.includes(item.numPed),
    );
    const lastPos = Math.max(...otherConfirmed.map((item) => item.posCar || 0), 0) + 1;
    const posCar = samePeso && !hasNewConfirmed ? stage.savedPosCar : lastPos;
    const motivo = samePeso && !hasNewConfirmed ? 'VOLTOU_POSICAO' : 'FOI_PARA_O_FIM';

    await this.cargo.updatePedidoCarga(snap.numPed, carga.codCar, posCar);
    if (!samePeso) await this.pedidos.createHistoricoPeso(snap.numPed, carga.id, snap.peso);
    await this.registrar(this.montarDecisao(
      carga, snap, motivo, stage.lastObservedSitPed, pesoConfirmado, snap.posCar, posCar,
    ));
    return { posCarDepois: posCar, pesoConfirmado };
  }

  private async pauseOrReset(
    carga: Carga,
    stage: PedidoStageRecord,
    snap: PedidoStageSnapshot,
    result: Result,
    retorno: RetornoConfirmado,
  ): Promise<void> {
    const now = this.now();
    const posCarAgora = retorno.posCarDepois ?? snap.posCar;
    const sitpedAntes = stage.lastObservedSitPed;
    if (stage.lastObservedSitPed === CONFIRMED) {
      const relogioJaZerado =
        stage.stageStartedAt === null &&
        stage.openAccumulatedMs === 0 &&
        stage.pausedAt === null;
      await this.stages.save(patch(stage, {
        stageStartedAt: null, openAccumulatedMs: 0, lastObservedSitPed: snap.sitPed, pausedAt: null,
      }));
      if (!relogioJaZerado) {
        const pesoConfirmado = await this.pesoConfirmadoDe(snap.numPed, retorno.pesoConfirmado);
        await this.registrar(this.montarDecisao(
          carga, snap, 'RESETOU_RELÓGIO', sitpedAntes, pesoConfirmado, posCarAgora, posCarAgora,
        ));
      }
      result.pedidosResetados.push(snap.numPed);
      return;
    }
    await this.stages.save(patch(stage, {
      stageStartedAt: null,
      openAccumulatedMs: stage.openAccumulatedMs + elapsed(stage, now),
      lastObservedSitPed: snap.sitPed,
      pausedAt: now,
    }));
    const pesoConfirmado = await this.pesoConfirmadoDe(snap.numPed, retorno.pesoConfirmado);
    await this.registrar(this.montarDecisao(
      carga, snap, 'PAUSOU_STAGE', sitpedAntes, pesoConfirmado, posCarAgora, posCarAgora,
    ));
    result.pedidosPausados.push(snap.numPed);
  }

  private montarDecisao(
    carga: Carga,
    snap: PedidoStageSnapshot,
    motivo: AppendLogMovimentacaoCargaInput['motivo'],
    sitpedAntes: number | null,
    pesoConfirmado: number | null,
    posCarAntes: number,
    posCarAgora: number,
  ): DecisaoDeStage {
    return {
      codCar: carga.codCar,
      numPed: snap.numPed,
      motivo,
      sitpedAntes,
      sitpedAgora: snap.sitPed,
      pesoConfirmado,
      pesoObservado: snap.peso,
      posCarAntes,
      posCarAgora,
    };
  }

  private async pesoConfirmadoDe(
    numPed: number,
    conhecido: number | null | undefined,
  ): Promise<number | null> {
    if (conhecido !== undefined) return conhecido;
    const hist = await this.pedidos.getLastHistoricoPeso(numPed);
    return hist?.peso ?? null;
  }

  private async registrar(decisao: DecisaoDeStage): Promise<void> {
    await this.movimentos.append({
      ...decisao,
      ocorridoEm: this.now(),
      origem: 'WATCHDOG',
      usuarioId: null,
      role: null,
      codCarDestino: null,
    });
  }
}
