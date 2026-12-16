import { Request, Response } from "express";
import { AppError } from "../../../../utils/AppError";
import type { AlertaPedidoAberturaRepository } from "../../repositories/AlertaPedidoAberturaRepository";
import { DispensarAlertaPedidoAberturaUseCase } from "../../useCases/DispensarAlertaPedidoAbertura.use-case";
import { ListarAlertasPedidoAberturaUseCase } from "../../useCases/ListarAlertasPedidoAbertura.use-case";
import { respondAppError } from "./IbcController";

type Portas = Pick<AlertaPedidoAberturaRepository, "listarDoUsuario" | "dispensar">;

export class IbcAlertaPedidoAberturaController {
  constructor(private readonly alertas: Portas) {}

  listar = async (req: Request, res: Response): Promise<Response> => {
    try {
      const lista = await new ListarAlertasPedidoAberturaUseCase(this.alertas).execute({
        userId: usuarioId(req),
      });
      return res.status(200).json(lista);
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao listar alertas de pedido com abertura");
    }
  };

  dispensar = async (req: Request, res: Response): Promise<Response> => {
    try {
      const resultado = await new DispensarAlertaPedidoAberturaUseCase(this.alertas).execute({
        alertaId: idDoAlerta(req),
        userId: usuarioId(req),
      });
      return res.status(200).json(resultado);
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao dispensar alerta de pedido com abertura");
    }
  };
}

function usuarioId(req: Request): string {
  if (!req.user?.id) {
    throw new AppError({
      message: "Usuário não autenticado",
      statusCode: 401,
      code: "IBC_ACTOR_REQUIRED",
    });
  }
  return req.user.id;
}

function idDoAlerta(req: Request): string {
  const id = req.params.id;
  if (typeof id !== "string" || id.length === 0) {
    throw new AppError({
      message: "Alerta não encontrado",
      statusCode: 404,
      code: "IBC_ALERTA_PEDIDO_ABERTURA_NAO_ENCONTRADO",
    });
  }
  return id;
}
