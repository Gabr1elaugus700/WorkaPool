import { NextFunction, Request, Response, Router } from "express";
import { authMiddleware } from "../../../../middlewares/authMiddleware";
import { AppError } from "../../../../utils/AppError";
import { assertCanLerAberturas } from "../../permissions/assertCanLerAberturas";
import type { IIbcAberturaRepository } from "../../repositories/IIbcAberturaRepository";
import { IbcAberturaController } from "../controllers/IbcAberturaController";
import { respondAppError } from "../controllers/IbcController";

/** Repete a permissão para o 403 sair com `IBC_ABERTURAS_FORBIDDEN`. */
function exigirLeituraAberturas(req: Request, res: Response, next: NextFunction): void {
  try {
    if (!req.user) {
      throw new AppError({
        message: "Usuário não autenticado",
        statusCode: 401,
        code: "IBC_ACTOR_REQUIRED",
      });
    }
    assertCanLerAberturas(req.user.role, req.user.codRep);
    next();
  } catch (err: unknown) {
    respondAppError(res, err, "Erro ao listar aberturas");
  }
}

export function createIbcAberturaRoutes(aberturas?: IIbcAberturaRepository): Router {
  const controller = new IbcAberturaController(aberturas);
  const router = Router();
  router.get("/", authMiddleware, exigirLeituraAberturas, controller.listar);
  return router;
}
