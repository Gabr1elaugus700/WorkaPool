export interface PedidoStageRecordProps {
  id: string;
  numPed: number;
  cargaId: string;
  codCar: number;
  stageStartedAt: Date | null;
  openAccumulatedMs: number;
  observedPeso: number;
  savedPosCar: number;
  confirmedNumPedsSnapshot: number[];
  lastObservedSitPed: number;
  pausedAt: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export type PedidoStageSaveInput = Omit<
  PedidoStageRecordProps,
  'id' | 'createdAt' | 'updatedAt'
>;

export class PedidoStageRecord {
  public id: string;
  public numPed: number;
  public cargaId: string;
  public codCar: number;
  public stageStartedAt: Date | null;
  public openAccumulatedMs: number;
  public observedPeso: number;
  public savedPosCar: number;
  public confirmedNumPedsSnapshot: number[];
  public lastObservedSitPed: number;
  public pausedAt: Date | null;
  public createdAt: Date;
  public updatedAt: Date;

  constructor(props: PedidoStageRecordProps) {
    this.id = props.id;
    this.numPed = props.numPed;
    this.cargaId = props.cargaId;
    this.codCar = props.codCar;
    this.stageStartedAt = props.stageStartedAt;
    this.openAccumulatedMs = props.openAccumulatedMs;
    this.observedPeso = props.observedPeso;
    this.savedPosCar = props.savedPosCar;
    this.confirmedNumPedsSnapshot = [...props.confirmedNumPedsSnapshot];
    this.lastObservedSitPed = props.lastObservedSitPed;
    this.pausedAt = props.pausedAt;
    this.createdAt = props.createdAt ?? new Date();
    this.updatedAt = props.updatedAt ?? this.createdAt;
  }

  apply(input: PedidoStageSaveInput): void {
    this.numPed = input.numPed;
    this.cargaId = input.cargaId;
    this.codCar = input.codCar;
    this.stageStartedAt = input.stageStartedAt;
    this.openAccumulatedMs = input.openAccumulatedMs;
    this.observedPeso = input.observedPeso;
    this.savedPosCar = input.savedPosCar;
    this.confirmedNumPedsSnapshot = [...input.confirmedNumPedsSnapshot];
    this.lastObservedSitPed = input.lastObservedSitPed;
    this.pausedAt = input.pausedAt;
    this.updatedAt = new Date();
  }
}
