import { Router } from "express";
import { authMiddleware } from "../../../../middlewares/authMiddleware";
import { validate } from "../../../../middlewares/validate";
import { AlertaPedidoAberturaRepository } from "../../repositories/AlertaPedidoAberturaRepository";
import { alertaPedidoAberturaSchemas } from "../../schemas/alertaPedidoAbertura.schemas";
import { IbcAlertaPedidoAberturaController } from "../controllers/IbcAlertaPedidoAberturaController";

type Portas = Pick<AlertaPedidoAberturaRepository, "listarDoUsuario" | "dispensar">;

export function createIbcAlertaPedidoAberturaRoutes(alertas?: Portas): Router {
  const controller = new IbcAlertaPedidoAberturaController(
    alertas ?? new AlertaPedidoAberturaRepository(),
  );
  const router = Router();
  router.get("/", authMiddleware, controller.listar);
  router.post(
    "/:id/dispensar",
    authMiddleware,
    validate(alertaPedidoAberturaSchemas.dispensar),
    controller.dispensar,
  );
  return router;
}
