import { Router } from "express";
import { Role } from "@prisma/client";
import { authMiddleware, requireRoles } from "../../../../middlewares/authMiddleware";
import type { MotivoPerdaRepository } from "../../repositories/MotivoPerdaRepository";
import { CreateMotivoPerdaUseCase } from "../../useCases/CreateMotivoPerdaUseCase";
import { DeleteMotivoPerdaUseCase } from "../../useCases/DeleteMotivoPerdaUseCase";
import { ListMotivosPerdaUseCase } from "../../useCases/ListMotivosPerdaUseCase";
import { UpdateMotivoPerdaUseCase } from "../../useCases/UpdateMotivoPerdaUseCase";
import { MotivoPerdaController } from "../controllers/MotivoPerdaController";

const gestores: Role[] = [Role.ADMIN, Role.GERENTE_DPTO];

export function createMotivoPerdaRoutes(repository: MotivoPerdaRepository): Router {
  const controller = new MotivoPerdaController({
    listMotivos: new ListMotivosPerdaUseCase(repository),
    createMotivo: new CreateMotivoPerdaUseCase(repository),
    updateMotivo: new UpdateMotivoPerdaUseCase(repository),
    deleteMotivo: new DeleteMotivoPerdaUseCase(repository),
  });
  const router = Router();

  router.get("/", authMiddleware, controller.list);
  router.post("/", authMiddleware, requireRoles(gestores), controller.create);
  router.patch("/:id", authMiddleware, requireRoles(gestores), controller.update);
  router.delete("/:id", authMiddleware, requireRoles(gestores), controller.remove);

  return router;
}
