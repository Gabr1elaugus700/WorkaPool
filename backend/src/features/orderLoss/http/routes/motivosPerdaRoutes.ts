import { Router } from "express";
import { Role } from "@prisma/client";
import { authMiddleware, requireRoles } from "../../../../middlewares/authMiddleware";
import { MotivosPerdaController } from "../controllers/MotivosPerdaController";

const router = Router();

const readRoles: Role[] = [
  Role.ADMIN,
  Role.GERENTE_DPTO,
  Role.LOGISTICA,
  Role.VENDAS,
];
const adminRoles: Role[] = [Role.ADMIN];

router.get("/", authMiddleware, requireRoles(readRoles), MotivosPerdaController.list);
router.post("/", authMiddleware, requireRoles(adminRoles), MotivosPerdaController.create);
router.patch("/:id", authMiddleware, requireRoles(adminRoles), MotivosPerdaController.update);
router.delete("/:id", authMiddleware, requireRoles(adminRoles), MotivosPerdaController.remove);

export default router;
