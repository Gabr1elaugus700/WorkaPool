import { Request, Response } from "express";
import { thrownMessage } from "../../../utils/thrownMessage";
import { Role } from "@prisma/client";
import { AppError } from "../../../utils/AppError";
import { mapAuthFailure } from "../services/mapAuthFailure";
import { userService } from "../services/userService";
import { CreateUserUseCase } from "../useCases/CreateUserUseCase";
import { UpdateUserUseCase } from "../useCases/UpdateUserUseCase";
import { AdminResetPasswordUseCase } from "../useCases/AdminResetPasswordUseCase";
import { SetUserActiveUseCase } from "../useCases/SetUserActiveUseCase";
import { ListUsersUseCase } from "../useCases/ListUsersUseCase";

function respondAuthFailure(
  err: unknown,
  res: Response,
  source: "login" | "changePasswordFirstLogin",
): Response {
  const mapped = mapAuthFailure(err, source);
  return res.status(mapped.statusCode).json({
    error: mapped.message,
    code: mapped.code,
    details: mapped.details,
  });
}

function handleAppError(err: unknown, res: Response, fallbackStatus = 500): Response {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
      details: err.details,
    });
  }

  const message = err instanceof Error ? err.message : "Erro interno";
  return res.status(fallbackStatus).json({ error: message });
}

export const authController = {
  register: async (_req: Request, res: Response) => {
    return res.status(403).json({
      error: "Cadastro público desabilitado. Solicite criação de conta ao administrador.",
      code: "REGISTER_DISABLED",
    });
  },
  login: async (req: Request, res: Response) => {
    const { user, password } = req.body;

    try {
      const { token, mustChangePassword } = await userService.login(user, password);
      return res.json({ token, mustChangePassword });
    } catch (err: unknown) {
      return respondAuthFailure(err, res, "login");
    }
  },

  changePasswordFirstLogin: async (req: Request, res: Response) => {
    const { user, newPassword } = req.body;
    try {
      const result = await userService.changePasswordFirstLogin(user, newPassword);
      return res.json(result);
    } catch (err: unknown) {
      return respondAuthFailure(err, res, "changePasswordFirstLogin");
    }
  }
};

export const userController = {
  create: async (req: Request, res: Response) => {
    const { user, password, role, name, codRep, departamentoId } = req.body;

    try {
      const useCase = new CreateUserUseCase();
      const createdUser = await useCase.execute({
        user,
        password,
        role: role as Role,
        name,
        codRep,
        departamentoId,
      });
      res.status(201).json(createdUser);
    } catch (err: unknown) {
      return handleAppError(err, res, 400);
    }
  },

  // CRUD básico de usuários
  findAll: async (req: Request, res: Response) => {
    try {
      const includeInactive = req.query.includeInactive === "true";
      const search = typeof req.query.search === "string" ? req.query.search : undefined;
      const useCase = new ListUsersUseCase();
      const users = await useCase.execute({ includeInactive, search });
      res.json(users);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Erro interno";
      res.status(500).json({ error: message });
    }
  },

  findById: async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const user = await userService.findById(id);
      res.json(user);
    } catch (err: unknown) {
      res.status(404).json({ error: thrownMessage(err) });
    }
  },

  update: async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const actorUserId = req.user?.id;
      if (!actorUserId) {
        return res.status(401).json({ error: "Usuário não autenticado" });
      }

      const useCase = new UpdateUserUseCase();
      const updatedUser = await useCase.execute({
        targetUserId: id,
        actorUserId,
        name: req.body.name,
        role: req.body.role,
        codRep: req.body.codRep,
      });
      res.json(updatedUser);
    } catch (err: unknown) {
      return handleAppError(err, res, 400);
    }
  },

  delete: async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      await userService.delete(id);
      res.status(204).send();
    } catch (err: unknown) {
      res.status(400).json({ error: thrownMessage(err) });
    }
  },

  // Buscar departamentos de um usuário específico (mantém no users pois é informação do usuário)
  getUserDepartments: async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);

      const departamentos = await userService.buscarDepartamentosDoUsuario(id);
      res.json(departamentos);
    } catch (err: unknown) {
      res.status(400).json({ error: thrownMessage(err) });
    }
  },

  resetPassword: async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const { password, mustChangePassword } = req.body;

      const useCase = new AdminResetPasswordUseCase();
      const updatedUser = await useCase.execute({
        targetUserId: id,
        newPassword: password,
        mustChangePassword,
      });
      res.json(updatedUser);
    } catch (err: unknown) {
      return handleAppError(err, res, 400);
    }
  },

  deactivate: async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const useCase = new SetUserActiveUseCase();
      const updatedUser = await useCase.execute({
        targetUserId: id,
        isActive: false,
      });
      res.json(updatedUser);
    } catch (err: unknown) {
      return handleAppError(err, res, 400);
    }
  },

  reactivate: async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const useCase = new SetUserActiveUseCase();
      const updatedUser = await useCase.execute({
        targetUserId: id,
        isActive: true,
      });
      res.json(updatedUser);
    } catch (err: unknown) {
      return handleAppError(err, res, 400);
    }
  },
};
