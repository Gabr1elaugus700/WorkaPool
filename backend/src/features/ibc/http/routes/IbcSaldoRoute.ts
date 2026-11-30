import { NextFunction, Request, Response, Router } from "express";
import { authMiddleware } from "../../../../middlewares/authMiddleware";
import { AppError } from "../../../../utils/AppError";
import { assertCanLerSaldoIbc } from "../../permissions/assertCanLerSaldoIbc";
import type { IIbcSaldoRepository } from "../../repositories/IbcSaldoRepository";
import { IbcSaldoController } from "../controllers/IbcSaldoController";
import { respondAppError } from "../controllers/IbcController";

function exigirLeitura(req: Request, res: Response, next: NextFunction): void {
  try {
    if (!req.user) {
      throw new AppError({ message: "Usuário não autenticado", statusCode: 401, code: "IBC_ACTOR_REQUIRED" });
    }
    assertCanLerSaldoIbc(req.user.role, req.user.codRep);
    next();
  } catch (err: unknown) {
    respondAppError(res, err, "Erro ao listar o saldo de IBC");
  }
}

export function createIbcSaldoRoutes(saldos?: IIbcSaldoRepository): Router {
  const controller = new IbcSaldoController(saldos);
  const router = Router();
  router.get("/", authMiddleware, exigirLeitura, controller.listar);
  return router;
}
