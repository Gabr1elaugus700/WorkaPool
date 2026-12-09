import { Request, Response } from "express";
import { respondAppError } from "./IbcController";
import { actor, invalidBody } from "./ibcControllerHelpers";
import { IbcChegaramAMaisHttpSchemas } from "../schemas/IbcChegaramAMaisSchema";
import { IbcConciliacaoRepository } from "../../repositories/IbcConciliacaoRepository";
import { IbcEntradaPatioRepository } from "../../repositories/IbcEntradaPatioRepository";
import { AbrirEntradaPatioUseCase } from "../../useCases/AbrirEntradaPatio.use-case";
import { ApontarVendaChegaramAMaisUseCase } from "../../useCases/ApontarVendaChegaramAMais.use-case";
import { ListVendasChegaramAMaisUseCase } from "../../useCases/ListVendasChegaramAMais.use-case";

export class IbcChegaramAMaisController {
  static async buscarVendas(req: Request, res: Response): Promise<Response> {
    try {
      const parsed = IbcChegaramAMaisHttpSchemas.busca.safeParse(req.query);
      if (!parsed.success) throw invalidBody("IBC_CHEGARAM_A_MAIS_INVALID_BODY", parsed.error.format());
      const vendas = await new ListVendasChegaramAMaisUseCase(new IbcConciliacaoRepository()).execute({
        termo: parsed.data.q,
        actorRole: actor(req).actorRole,
      });
      return res.status(200).json(vendas);
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao buscar venda de Chegaram a mais");
    }
  }

  static async apontarVenda(req: Request, res: Response): Promise<Response> {
    try {
      const cardId = req.params.cardId;
      if (!cardId) {
        return res.status(400).json({
          error: "Card de Chegaram a mais inválido.",
          code: "IBC_CHEGARAM_A_MAIS_NAO_ENCONTRADO",
        });
      }
      const parsed = IbcChegaramAMaisHttpSchemas.venda.safeParse(req.body ?? {});
      if (!parsed.success) throw invalidBody("IBC_CHEGARAM_A_MAIS_INVALID_BODY", parsed.error.format());
      const now = () => new Date();
      const apontada = await new ApontarVendaChegaramAMaisUseCase(
        new IbcConciliacaoRepository(),
        new AbrirEntradaPatioUseCase(new IbcEntradaPatioRepository(), now),
        now,
      ).execute({
        cardId,
        identificador: parsed.data.identificador,
        ...actor(req),
      });
      return res.status(200).json(apontada);
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao apontar a venda no card de Chegaram a mais");
    }
  }
}
