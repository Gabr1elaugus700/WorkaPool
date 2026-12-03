import {
  AppendLogMovimentacaoCargaInput,
  ILogMovimentacaoCargaRepository,
  LogMovimentacaoCargaRecord,
} from '../../src/features/cargo/repositories/LogMovimentacaoCargaRepository';

export class MemoryLogMovimentacaoCarga implements ILogMovimentacaoCargaRepository {
  private readonly rows: LogMovimentacaoCargaRecord[] = [];

  async append(
    input: AppendLogMovimentacaoCargaInput,
  ): Promise<LogMovimentacaoCargaRecord> {
    const row: LogMovimentacaoCargaRecord = {
      id: `mov-${this.rows.length + 1}`,
      ...input,
    };
    this.rows.push(row);
    return { ...row };
  }

  async listByCarga(codCar: number): Promise<LogMovimentacaoCargaRecord[]> {
    return this.rows
      .filter((row) => row.codCar === codCar)
      .map((row) => ({ ...row }));
  }

  async listByPedido(numPed: number): Promise<LogMovimentacaoCargaRecord[]> {
    return this.rows
      .filter((row) => row.numPed === numPed)
      .map((row) => ({ ...row }));
  }
}

export function semInstante(
  row: LogMovimentacaoCargaRecord,
): Omit<LogMovimentacaoCargaRecord, 'id' | 'ocorridoEm'> {
  const { id: _id, ocorridoEm: _ocorridoEm, ...decisao } = row;
  return decisao;
}
