import {
  MotivoLogMovimentacaoCarga,
  OrigemLogMovimentacaoCarga,
  Prisma,
  PrismaClient,
  Role,
} from '@prisma/client';
import prismaInstance from '../../../config/prisma';

const newestOcorridoEm = [{ ocorridoEm: 'desc' as const }];

type MovimentacaoFacts = {
  codCar: number;
  numPed: number;
  ocorridoEm: Date;
  motivo: MotivoLogMovimentacaoCarga;
  sitpedAntes: number | null;
  sitpedAgora: number | null;
  pesoConfirmado: number | null;
  pesoObservado: number | null;
  posCarAntes: number | null;
  posCarAgora: number | null;
  codCarDestino: number | null;
};

type MovimentacaoDeUsuario = {
  origem: typeof OrigemLogMovimentacaoCarga.USUARIO;
  usuarioId: string;
  role: Role;
};

type MovimentacaoDeWatchdog =
  | {
      origem: typeof OrigemLogMovimentacaoCarga.WATCHDOG;
      usuarioId: string;
      role: Role;
    }
  | {
      origem: typeof OrigemLogMovimentacaoCarga.WATCHDOG;
      usuarioId: null;
      role: null;
    };

export type AppendLogMovimentacaoCargaInput = MovimentacaoFacts &
  (MovimentacaoDeUsuario | MovimentacaoDeWatchdog);

export type LogMovimentacaoCargaRecord = {
  id: string;
  codCar: number;
  numPed: number;
  ocorridoEm: Date;
  origem: OrigemLogMovimentacaoCarga;
  usuarioId: string | null;
  role: Role | null;
  motivo: MotivoLogMovimentacaoCarga;
  sitpedAntes: number | null;
  sitpedAgora: number | null;
  pesoConfirmado: number | null;
  pesoObservado: number | null;
  posCarAntes: number | null;
  posCarAgora: number | null;
  codCarDestino: number | null;
};

export interface ILogMovimentacaoCargaRepository {
  append(input: AppendLogMovimentacaoCargaInput): Promise<LogMovimentacaoCargaRecord>;
  listByCarga(codCar: number): Promise<LogMovimentacaoCargaRecord[]>;
  listByPedido(numPed: number): Promise<LogMovimentacaoCargaRecord[]>;
}

type WeightValue = Prisma.Decimal | number | string | null;

type LogMovimentacaoCargaRow = {
  id: string;
  codCar: number;
  numPed: number;
  ocorridoEm: Date;
  origem: OrigemLogMovimentacaoCarga;
  usuarioId: string | null;
  role: Role | null;
  motivo: MotivoLogMovimentacaoCarga;
  sitpedAntes: number | null;
  sitpedAgora: number | null;
  pesoConfirmado: WeightValue;
  pesoObservado: WeightValue;
  posCarAntes: number | null;
  posCarAgora: number | null;
  codCarDestino: number | null;
};

function toNumber(value: WeightValue): number | null {
  if (value === null) {
    return null;
  }
  return Number(value);
}

function mapRow(row: LogMovimentacaoCargaRow): LogMovimentacaoCargaRecord {
  return {
    id: row.id,
    codCar: row.codCar,
    numPed: row.numPed,
    ocorridoEm: row.ocorridoEm,
    origem: row.origem,
    usuarioId: row.usuarioId,
    role: row.role,
    motivo: row.motivo,
    sitpedAntes: row.sitpedAntes,
    sitpedAgora: row.sitpedAgora,
    pesoConfirmado: toNumber(row.pesoConfirmado),
    pesoObservado: toNumber(row.pesoObservado),
    posCarAntes: row.posCarAntes,
    posCarAgora: row.posCarAgora,
    codCarDestino: row.codCarDestino,
  };
}

export class LogMovimentacaoCargaRepository implements ILogMovimentacaoCargaRepository {
  constructor(private readonly prisma: PrismaClient = prismaInstance) {}

  async append(input: AppendLogMovimentacaoCargaInput): Promise<LogMovimentacaoCargaRecord> {
    const row = await this.prisma.logMovimentacaoCarga.create({
      data: {
        codCar: input.codCar,
        numPed: input.numPed,
        ocorridoEm: input.ocorridoEm,
        origem: input.origem,
        usuarioId: input.usuarioId,
        role: input.role,
        motivo: input.motivo,
        sitpedAntes: input.sitpedAntes,
        sitpedAgora: input.sitpedAgora,
        pesoConfirmado: input.pesoConfirmado,
        pesoObservado: input.pesoObservado,
        posCarAntes: input.posCarAntes,
        posCarAgora: input.posCarAgora,
        codCarDestino: input.codCarDestino,
      },
    });
    return mapRow(row);
  }

  async listByCarga(codCar: number): Promise<LogMovimentacaoCargaRecord[]> {
    return this.list({ codCar });
  }

  async listByPedido(numPed: number): Promise<LogMovimentacaoCargaRecord[]> {
    return this.list({ numPed });
  }

  private async list(
    where: Prisma.LogMovimentacaoCargaWhereInput,
  ): Promise<LogMovimentacaoCargaRecord[]> {
    const rows = await this.prisma.logMovimentacaoCarga.findMany({
      where,
      orderBy: newestOcorridoEm,
    });
    return rows.map(mapRow);
  }
}
