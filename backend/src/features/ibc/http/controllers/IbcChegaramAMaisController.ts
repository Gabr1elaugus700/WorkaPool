import { Request, Response } from "express";
import { respondAppError } from "./IbcController";
import { actor, invalidBody } from "./ibcControllerHelpers";
import { IbcChegaramAMaisHttpSchemas } from "../schemas/IbcChegaramAMaisSchema";
import { IbcConciliacaoRepository } from "../../repositories/IbcConciliacaoRepository";
import { IbcEntradaPatioRepository } from "../../repositories/IbcEntradaPatioRepository";
import { AbrirEntradaPatioUseCase } from "../../useCases/AbrirEntradaPatio.use-case";
import { ApontarAberturaChegaramAMaisUseCase } from "../../useCases/ApontarAberturaChegaramAMais.use-case";
import { ApontarVendaChegaramAMaisUseCase } from "../../useCases/ApontarVendaChegaramAMais.use-case";
import { ListarAberturasChegaramAMaisUseCase } from "../../useCases/ListarAberturasChegaramAMais.use-case";
import { ListVendasChegaramAMaisUseCase } from "../../useCases/ListVendasChegaramAMais.use-case";

export class IbcChegaramAMaisController {
  static async listarAberturas(req: Request, res: Response): Promise<Response> {
    try {
      const busca = typeof req.query.busca === "string" ? req.query.busca : "";
      const parsed = IbcChegaramAMaisHttpSchemas.buscaAbertura.safeParse({ busca });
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
