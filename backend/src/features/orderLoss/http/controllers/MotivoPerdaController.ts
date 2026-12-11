import { Request, Response } from "express";
import type { ZodError } from "zod";
import { AppError } from "../../../../utils/AppError";
import type { MotivoPerda } from "../../repositories/MotivoPerdaRepository";
import { CreateMotivoPerdaUseCase } from "../../useCases/CreateMotivoPerdaUseCase";
import { DeleteMotivoPerdaUseCase } from "../../useCases/DeleteMotivoPerdaUseCase";
import { ListMotivosPerdaUseCase } from "../../useCases/ListMotivosPerdaUseCase";
import { UpdateMotivoPerdaUseCase } from "../../useCases/UpdateMotivoPerdaUseCase";
import {
  createMotivoPerdaSchema,
  deleteMotivoPerdaSchema,
  updateMotivoPerdaSchema,
} from "../schemas/motivoPerdaSchemas";

export type MotivoPerdaControllerDeps = {
  listMotivos: ListMotivosPerdaUseCase;
  createMotivo: CreateMotivoPerdaUseCase;
  updateMotivo: UpdateMotivoPerdaUseCase;
  deleteMotivo: DeleteMotivoPerdaUseCase;
};

function toMotivoPerdaResponse(motivo: MotivoPerda) {
  return {
    id: motivo.id,
    nome: motivo.nome,
    ativo: motivo.ativo,
  };
}

function validationMessage(error: ZodError): string {
  return error.issues[0]?.message ?? "Dados inválidos";
}

function handleError(err: unknown, res: Response): Response {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
    });
  }
  const message = err instanceof Error ? err.message : "Erro interno";
  return res.status(500).json({ error: message, code: "INTERNAL_ERROR" });
}

function actorFrom(req: Request): { role: string } {
  if (!req.user) {
    throw new AppError({
      message: "Usuário não autenticado",
      statusCode: 401,
      code: "UNAUTHORIZED",
    });
  }
  return { role: req.user.role };
}

export class MotivoPerdaController {
  constructor(private readonly deps: MotivoPerdaControllerDeps) {}

  list = async (req: Request, res: Response): Promise<Response> => {
    try {
      const motivos = await this.deps.listMotivos.execute(actorFrom(req));
      return res.status(200).json({ motivos: motivos.map(toMotivoPerdaResponse) });
    } catch (err) {
      return handleError(err, res);
    }
  };

  create = async (req: Request, res: Response): Promise<Response> => {
    try {
      const parsed = createMotivoPerdaSchema.safeParse({ body: req.body });
      if (!parsed.success) {
        return res.status(400).json({ error: validationMessage(parsed.error) });
      }
      const motivo = await this.deps.createMotivo.execute(actorFrom(req), {
        nome: parsed.data.body.nome,
      });
      return res.status(201).json(toMotivoPerdaResponse(motivo));
    } catch (err) {
      return handleError(err, res);
    }
  };

  update = async (req: Request, res: Response): Promise<Response> => {
    try {
      const parsed = updateMotivoPerdaSchema.safeParse({
        params: req.params,
        body: req.body,
      });
      if (!parsed.success) {
        return res.status(400).json({ error: validationMessage(parsed.error) });
      }
      if (parsed.data.body.nome === undefined && parsed.data.body.ativo === undefined) {
        return res.status(400).json({ error: "Informe o nome ou a situação do motivo" });
      }
      const motivo = await this.deps.updateMotivo.execute(
        actorFrom(req),
        parsed.data.params.id,
        parsed.data.body,
      );
      return res.status(200).json(toMotivoPerdaResponse(motivo));
    } catch (err) {
      return handleError(err, res);
    }
  };

  remove = async (req: Request, res: Response): Promise<Response> => {
    try {
      const parsed = deleteMotivoPerdaSchema.safeParse({ params: req.params });
      if (!parsed.success) {
        return res.status(400).json({ error: validationMessage(parsed.error) });
      }
      await this.deps.deleteMotivo.execute(actorFrom(req), parsed.data.params.id);
      return res.status(204).send();
    } catch (err) {
      return handleError(err, res);
    }
  };
}
