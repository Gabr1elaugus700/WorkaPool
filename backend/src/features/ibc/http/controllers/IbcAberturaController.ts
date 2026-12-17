import { Request, Response } from "express";
import { AppError } from "../../../../utils/AppError";
import { toAberturaPainelResponse } from "../../mappers/aberturaPainel.mapper";
import type { IIbcAberturaRepository } from "../../repositories/IIbcAberturaRepository";
import { IbcAberturaRepository } from "../../repositories/IbcAberturaRepository";
import { ListAberturasPainelUseCase } from "../../useCases/ListAberturasPainel.use-case";
import { respondAppError } from "./IbcController";

export class IbcAberturaController {
  constructor(private readonly aberturas: IIbcAberturaRepository = new IbcAberturaRepository()) {}

  listar = async (req: Request, res: Response): Promise<Response> => {
    try {
      if (!req.user) {
        throw new AppError({
          message: "Usuário não autenticado",
          statusCode: 401,
          code: "IBC_ACTOR_REQUIRED",
        });
      }
      const painel = await new ListAberturasPainelUseCase(this.aberturas).execute({
        role: req.user.role,
        codRep: req.user.codRep,
        now: new Date(),
      });
      return res.status(200).json(toAberturaPainelResponse(painel));
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao listar aberturas");
    }
  };
}
