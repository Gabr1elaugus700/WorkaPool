import { Request, Response } from "express";
import { AppError } from "../../../../utils/AppError";
import { MotivoPerda } from "../../entities/MotivoPerda";
import { CreateMotivoPerdaUseCase } from "../../useCases/CreateMotivoPerdaUseCase";
import { DeleteMotivoPerdaUseCase } from "../../useCases/DeleteMotivoPerdaUseCase";
import { ListMotivosPerdaUseCase } from "../../useCases/ListMotivosPerdaUseCase";
import { UpdateMotivoPerdaUseCase } from "../../useCases/UpdateMotivoPerdaUseCase";
import {
  CreateMotivoPerdaSchema,
  ListMotivosPerdaQuerySchema,
  MotivoPerdaIdSchema,
  UpdateMotivoPerdaSchema,
} from "../schemas/orderSchemas";

function toResponse(motivo: MotivoPerda) {
  return {
    id: motivo.id,
    nome: motivo.nome,
    ativo: motivo.ativo,
    ordem: motivo.ordem,
    createdAt: motivo.createdAt,
    updatedAt: motivo.updatedAt,
  };
}

function sendError(res: Response, err: unknown, fallback: string): Response {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
    });
  }
  return res.status(500).json({ error: fallback });
}

export class MotivosPerdaController {
  static async list(req: Request, res: Response): Promise<Response> {
    try {
      const currentUser = req.user;
      if (!currentUser) {
        return res.status(401).json({ error: "Usuário não autenticado" });
      }

      const parsed = ListMotivosPerdaQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        return res.status(400).json({
          error: "Filtros inválidos",
          details: parsed.error.format(),
        });
      }

      const useCase = new ListMotivosPerdaUseCase();
      const motivos = await useCase.execute({
        isAdmin: currentUser.role === "ADMIN",
        somenteAtivos: parsed.data.ativos === "true",
      });

      return res.status(200).json(motivos.map(toResponse));
    } catch (err) {
      return sendError(res, err, "Erro ao listar motivos de perda");
    }
  }

  static async create(req: Request, res: Response): Promise<Response> {
    try {
      const parsed = CreateMotivoPerdaSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: "Dados inválidos",
          details: parsed.error.format(),
        });
      }

      const useCase = new CreateMotivoPerdaUseCase();
      const motivo = await useCase.execute(parsed.data);
      return res.status(201).json(toResponse(motivo));
    } catch (err) {
      return sendError(res, err, "Erro ao cadastrar motivo de perda");
    }
  }

  static async update(req: Request, res: Response): Promise<Response> {
    try {
      const params = MotivoPerdaIdSchema.safeParse(req.params);
      if (!params.success) {
        return res.status(400).json({
          error: "Dados inválidos",
          details: params.error.format(),
        });
      }

      const parsed = UpdateMotivoPerdaSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: "Dados inválidos",
          details: parsed.error.format(),
        });
      }

      const useCase = new UpdateMotivoPerdaUseCase();
      const motivo = await useCase.execute({ id: params.data.id, ...parsed.data });
      return res.status(200).json(toResponse(motivo));
    } catch (err) {
      return sendError(res, err, "Erro ao atualizar motivo de perda");
    }
  }

  static async remove(req: Request, res: Response): Promise<Response> {
    try {
      const params = MotivoPerdaIdSchema.safeParse(req.params);
      if (!params.success) {
        return res.status(400).json({
          error: "Dados inválidos",
          details: params.error.format(),
        });
      }

      const useCase = new DeleteMotivoPerdaUseCase();
      await useCase.execute(params.data.id);
      return res.status(204).send();
    } catch (err) {
      return sendError(res, err, "Erro ao excluir motivo de perda");
    }
  }
}
