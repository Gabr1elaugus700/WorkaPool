import {
  type AppendLogMovimentacaoCargaInput,
  type ILogMovimentacaoCargaRepository,
  type LogMovimentacaoCargaRecord,
} from '../../src/features/cargo/repositories/LogMovimentacaoCargaRepository';

export class InMemoryLogMovimentacaoCargaRepository implements ILogMovimentacaoCargaRepository {
  private readonly records: LogMovimentacaoCargaRecord[] = [];

  async append(input: AppendLogMovimentacaoCargaInput): Promise<LogMovimentacaoCargaRecord> {
    const record: LogMovimentacaoCargaRecord = {
      id: `mov-${this.records.length + 1}`,
      ...input,
    };
    this.records.push(record);
    return record;
  }

  async listByCarga(codCar: number): Promise<LogMovimentacaoCargaRecord[]> {
    return this.listar((record) => record.codCar === codCar);
  }

  async listByPedido(numPed: number): Promise<LogMovimentacaoCargaRecord[]> {
    return this.listar((record) => record.numPed === numPed);
  }

  private listar(
    match: (record: LogMovimentacaoCargaRecord) => boolean,
  ): LogMovimentacaoCargaRecord[] {
    return this.records
      .filter(match)
      .sort((left, right) => right.ocorridoEm.getTime() - left.ocorridoEm.getTime());
  }
}
