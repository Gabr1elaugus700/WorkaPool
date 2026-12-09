import { Request, Response } from "express";
import { respondAppError } from "./IbcController";
import { actor, invalidBody } from "./ibcControllerHelpers";
import { IbcChegaramAMaisHttpSchemas } from "../schemas/IbcChegaramAMaisSchema";
import { IbcConciliacaoRepository } from "../../repositories/IbcConciliacaoRepository";
import { IbcEntradaPatioRepository } from "../../repositories/IbcEntradaPatioRepository";
import { AbrirEntradaPatioUseCase } from "../../useCases/AbrirEntradaPatio.use-case";
import { ApontarAberturaChegaramAMaisUseCase } from "../../useCases/ApontarAberturaChegaramAMais.use-case";
import { ListarAberturasChegaramAMaisUseCase } from "../../useCases/ListarAberturasChegaramAMais.use-case";

export class IbcChegaramAMaisController {
  static async listarAberturas(req: Request, res: Response): Promise<Response> {
    try {
      const busca = typeof req.query.busca === "string" ? req.query.busca : "";
      const parsed = IbcChegaramAMaisHttpSchemas.busca.safeParse({ busca });
      if (!parsed.success) throw invalidBody("IBC_CHEGARAM_A_MAIS_INVALID_BODY", parsed.error.format());
      const repo = new IbcConciliacaoRepository();
      const view = await new ListarAberturasChegaramAMaisUseCase({
        listar: () => repo.listCandidatosAberturaEmpresa(),
      }).execute({ actorRole: actor(req).actorRole, busca: parsed.data.busca });
      return res.status(200).json(view);
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao buscar aberturas");
    }
  }

  static async apontarAbertura(req: Request, res: Response): Promise<Response> {
    try {
      const parsed = IbcChegaramAMaisHttpSchemas.apontarAbertura.safeParse(req.body ?? {});
      if (!parsed.success) throw invalidBody("IBC_CHEGARAM_A_MAIS_INVALID_BODY", parsed.error.format());
      const repo = new IbcConciliacaoRepository();
      const { actorRole, actorId } = actor(req);
      const resultado = await new ApontarAberturaChegaramAMaisUseCase(
        {
          findCard: (cardId) => repo.findCardChegaramAMais(cardId),
          findIbc: async (ibcId) => (await repo.listIbcsNoCiclo([ibcId]))[0] ?? null,
          apontar: (cmd, abrir) => repo.apontarAberturaChegaramAMais(cmd, abrir),
        },
        new AbrirEntradaPatioUseCase(new IbcEntradaPatioRepository()),
      ).execute({
        cardId: String(req.params.cardId),
        ibcId: parsed.data.ibcId,
        actorRole,
        actorId,
      });
      return res.status(201).json(resultado);
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao apontar a abertura");
    }
  }
}
