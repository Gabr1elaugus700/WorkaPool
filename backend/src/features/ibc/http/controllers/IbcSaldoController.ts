import { Request, Response } from "express";
import { AppError } from "../../../../utils/AppError";
import type { IIbcSaldoRepository } from "../../repositories/IbcSaldoRepository";
import { IbcSaldoRepository } from "../../repositories/IbcSaldoRepository";
import { ListarSaldoIbcUseCase } from "../../useCases/ListarSaldoIbc.use-case";
import { RegistrarLancamentoManualSaldoIbcUseCase } from "../../useCases/RegistrarLancamentoManualSaldoIbc.use-case";
import { IbcSaldoHttpSchemas } from "../schemas/IbcSaldoSchema";
import { respondAppError } from "./IbcController";

export class IbcSaldoController {
  constructor(private readonly saldos: IIbcSaldoRepository = new IbcSaldoRepository()) {}

  listar = async (req: Request, res: Response): Promise<Response> => {
    try {
      if (!req.user) {
        throw new AppError({ message: "Usuário não autenticado", statusCode: 401, code: "IBC_ACTOR_REQUIRED" });
      }
      const vendedores = await new ListarSaldoIbcUseCase(this.saldos).execute({
        role: req.user.role,
        codRep: req.user.codRep,
      });
      return res.status(200).json({ vendedores });
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao listar o saldo de IBC");
    }
  };

  registrar = async (req: Request, res: Response): Promise<Response> => {
    try {
      if (!req.user) {
        throw new AppError({ message: "Usuário não autenticado", statusCode: 401, code: "IBC_ACTOR_REQUIRED" });
      }
      const parsed = IbcSaldoHttpSchemas.lancamento.safeParse(req.body ?? {});
      if (!parsed.success) {
        throw new AppError({
          message: "Corpo do lançamento inválido",
          statusCode: 400,
          code: "IBC_SALDO_INVALID_BODY",
        });
      }
      await new RegistrarLancamentoManualSaldoIbcUseCase(this.saldos).execute({
        role: req.user.role,
        actorId: req.user.id,
        pedido: parsed.data,
      });
      return res.status(201).json({ ok: true });
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao registrar o lançamento de saldo");
    }
  };
}
