import { NextFunction, Request, Response, Router } from "express";
import { authMiddleware } from "../../../../middlewares/authMiddleware";
import { AppError } from "../../../../utils/AppError";
import { assertCanAjustarSaldoIbc } from "../../permissions/assertCanAjustarSaldoIbc";
import { assertCanLerSaldoIbc } from "../../permissions/assertCanLerSaldoIbc";
import type { IIbcSaldoRepository } from "../../repositories/IbcSaldoRepository";
import { IbcSaldoController } from "../controllers/IbcSaldoController";
import { respondAppError } from "../controllers/IbcController";

function exigir(leitura: boolean) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      if (!req.user) {
        throw new AppError({ message: "Usuário não autenticado", statusCode: 401, code: "IBC_ACTOR_REQUIRED" });
      }
      if (leitura) assertCanLerSaldoIbc(req.user.role, req.user.codRep);
      else assertCanAjustarSaldoIbc(req.user.role);
      next();
    } catch (err: unknown) {
      respondAppError(res, err, "Erro no saldo de IBC");
    }
  };
}

export function createIbcSaldoRoutes(saldos?: IIbcSaldoRepository): Router {
  const controller = new IbcSaldoController(saldos);
  const router = Router();
  router.get("/", authMiddleware, exigir(true), controller.listar);
  router.post("/lancamentos", authMiddleware, exigir(false), controller.registrar);
  return router;
}
