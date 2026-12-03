import { Role } from "@prisma/client";
import { AppError } from "../../../utils/AppError";
import {
  ILogMovimentacaoCargaRepository,
  LogMovimentacaoCargaRecord,
} from "../repositories/LogMovimentacaoCargaRepository";
import type { PedidoCodRepLookup } from "../repositories/PedidoCodRepLookup";

const cargoMovimentoReadRoles: readonly Role[] = [
  Role.ADMIN, Role.USER, Role.VENDAS, Role.LOGISTICA, Role.ALMOX, Role.GERENTE_DPTO,
];
const logMovimentacaoPage = { defaultLimit: 50, maxLimit: 100 } as const;
export type LogMovimentacaoCargaDto = Omit<LogMovimentacaoCargaRecord, "ocorridoEm"> & {
  ocorridoEm: string;
};
type Caller = {
  role: Role;
  codRep?: number;
  limit?: number;
  before?: { ocorridoEm: Date; id: string };
};
export type ListLogMovimentacaoCargaInput = Caller & ({ codCar: number } | { numPed: number });

export class ListLogMovimentacaoCargaUseCase {
  constructor(
    private readonly log: ILogMovimentacaoCargaRepository,
    private readonly codRepDosPedidos: PedidoCodRepLookup,
  ) {}

  async execute(input: ListLogMovimentacaoCargaInput): Promise<LogMovimentacaoCargaDto[]> {
    if (!cargoMovimentoReadRoles.includes(input.role)) {
      throw new AppError({ message: "Acesso negado", statusCode: 403, code: "CARGO_MOVIMENTO_FORBIDDEN" });
    }
    const records = "numPed" in input
      ? await this.log.listByPedido(input.numPed)
      : await this.log.listByCarga(input.codCar);
    const ordered = [...(await visibleToVendas(records, input, this.codRepDosPedidos))].sort(newestFirst);
    const start = startAfter(ordered, input.before);
    return ordered.slice(start, start + resolveLimit(input.limit)).map(toDto);
  }
}

async function visibleToVendas(
  records: LogMovimentacaoCargaRecord[],
  caller: Caller,
  representantes: PedidoCodRepLookup,
): Promise<LogMovimentacaoCargaRecord[]> {
  if (caller.role !== Role.VENDAS) return records;
  if (caller.codRep == null || caller.codRep <= 0) return [];
  const numPeds = [...new Set(records.map((row) => row.numPed))];
  if (numPeds.length === 0) return [];
  const owners = await representantes.findCodRepByNumPeds(numPeds);
  return records.filter((row) => owners.get(row.numPed) === caller.codRep);
}

function newestFirst(left: LogMovimentacaoCargaRecord, right: LogMovimentacaoCargaRecord): number {
  const delta = right.ocorridoEm.getTime() - left.ocorridoEm.getTime();
  if (delta !== 0) return delta;
  return left.id < right.id ? 1 : left.id > right.id ? -1 : 0;
}
function resolveLimit(limit: number | undefined): number {
  if (limit == null || !Number.isInteger(limit) || limit <= 0) return logMovimentacaoPage.defaultLimit;
  return Math.min(limit, logMovimentacaoPage.maxLimit);
}

function startAfter(records: LogMovimentacaoCargaRecord[], before: Caller["before"]): number {
  if (!before) return 0;
  const exact = records.findIndex(
    (row) => row.id === before.id && row.ocorridoEm.getTime() === before.ocorridoEm.getTime(),
  );
  if (exact >= 0) return exact + 1;
  const older = records.findIndex((row) => row.ocorridoEm.getTime() < before.ocorridoEm.getTime());
  return older < 0 ? records.length : older;
}

function toDto(row: LogMovimentacaoCargaRecord): LogMovimentacaoCargaDto {
  return { ...row, ocorridoEm: row.ocorridoEm.toISOString() };
}
