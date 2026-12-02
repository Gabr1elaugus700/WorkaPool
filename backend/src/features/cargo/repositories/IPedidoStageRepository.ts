import {
  PedidoStageRecord,
  PedidoStageSaveInput,
} from '../entities/PedidoStageRecord';

export interface IPedidoStageRepository {
  findActiveByPedidoCarga(
    numPed: number,
    codCar: number,
  ): Promise<PedidoStageRecord | null>;
  save(input: PedidoStageSaveInput): Promise<PedidoStageRecord>;
}
