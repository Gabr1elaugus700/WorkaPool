import { Request, Response } from "express";
import { Role } from "@prisma/client";
import { AppError } from "../../../../utils/AppError";
import {
  LogMovimentacaoCargaRepository,
  type ILogMovimentacaoCargaRepository,
} from "../../repositories/LogMovimentacaoCargaRepository";
import type { PedidoCodRepLookup } from "../../repositories/PedidoCodRepLookup";
import { SapiensPedidoCodRepLookup } from "../../repositories/SapiensPedidoCodRepLookup";
import {
  ListLogMovimentacaoCargaUseCase,
  LogMovimentacaoCargaDto,
} from "../../useCases/ListLogMovimentacaoCarga.use-case";

export type LogMovimentacaoDeps = {
  log?: ILogMovimentacaoCargaRepository;
  representantes?: PedidoCodRepLookup;
};
type Caller = { role: Role; codRep?: number };
type Page = { limit?: number; before?: { ocorridoEm: Date; id: string } };
let deps: LogMovimentacaoDeps = {};

export class LogMovimentacaoCargaController {
  static useDeps(next: LogMovimentacaoDeps): void {
    deps = next;
  }

  static porCarga(req: Request, res: Response): Promise<Response> {
    return respond(req, res, (caller) =>
      useCase().execute({ ...caller, codCar: Number(req.params.codCar), ...pageOf(req) }),
    );
  }

  static porPedido(req: Request, res: Response): Promise<Response> {
    return respond(req, res, (caller) =>
      useCase().execute({ ...caller, numPed: Number(req.params.numPed), ...pageOf(req) }),
    );
  }
}

function useCase(): ListLogMovimentacaoCargaUseCase {
  return new ListLogMovimentacaoCargaUseCase(
    deps.log ?? new LogMovimentacaoCargaRepository(),
    deps.representantes ?? new SapiensPedidoCodRepLookup(),
  );
}

async function respond(
  req: Request,
  res: Response,
  read: (caller: Caller) => Promise<LogMovimentacaoCargaDto[]>,
): Promise<Response> {
  try {
    const user = req.user;
    if (!user) return res.status(401).json({ error: "Usuário não autenticado" });
    return res.status(200).json(await read({ role: user.role, codRep: user.codRep }));
  } catch (err: unknown) {
    if (err instanceof AppError) {
      return res.status(err.statusCode).json({ error: err.message, code: err.code, details: err.details });
    }
    return res.status(500).json({ error: "Erro ao consultar o log de movimentação", code: "INTERNAL_ERROR" });
  }
}

function pageOf(req: Request): Page {
  const limit = typeof req.query.limit === "string" ? Number(req.query.limit) : undefined;
  const before = typeof req.query.before === "string" ? req.query.before : undefined;
  const beforeId = typeof req.query.beforeId === "string" ? req.query.beforeId : undefined;
  return {
    limit,
    before: before && beforeId ? { ocorridoEm: new Date(before), id: beforeId } : undefined,
  };
}
