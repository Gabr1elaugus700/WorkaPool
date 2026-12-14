import { Request, Response } from "express";
import { respondAppError } from "./IbcController";
import { actor, invalidBody } from "./ibcControllerHelpers";
import { IbcEntradaPatioHttpSchemas } from "../schemas/IbcEntradaPatioSchema";
import { IbcEntradaPatioRepository } from "../../repositories/IbcEntradaPatioRepository";
import { IbcConciliacaoRepository } from "../../repositories/IbcConciliacaoRepository";
import { IbcCadastroRepository } from "../../repositories/IbcCadastroRepository";
import { IbcProdutoRepository } from "../../repositories/IbcProdutoRepository";
import { ProdutoGrupoCatalogoRepository } from "../../repositories/ProdutoGrupoCatalogoRepository";
import { AbrirEntradaPatioUseCase } from "../../useCases/AbrirEntradaPatio.use-case";
import { CadastrarIbcChegaramAMaisUseCase } from "../../useCases/CadastrarIbcChegaramAMais.use-case";
import { ConcluirEntradaPatioUseCase } from "../../useCases/ConcluirEntradaPatio.use-case";
import { ListEntradasPatioPendentesUseCase } from "../../useCases/ListEntradasPatioPendentes.use-case";
import { VincularChecklistEntradaPatioUseCase } from "../../useCases/VincularChecklistEntradaPatio.use-case";

export class IbcEntradaPatioController {
  static async listar(req: Request, res: Response): Promise<Response> {
    try {
      const itens = await new ListEntradasPatioPendentesUseCase(new IbcEntradaPatioRepository()).execute(
        actor(req).actorRole,
      );
      return res.status(200).json(itens);
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao listar entradas no pátio");
    }
  }

  static async abrir(req: Request, res: Response): Promise<Response> {
    try {
      const parsed = IbcEntradaPatioHttpSchemas.abrir.safeParse(req.body);
      if (!parsed.success) throw invalidBody("IBC_ENTRADA_INVALID_BODY", parsed.error.format());
      const entrada = await new AbrirEntradaPatioUseCase(new IbcEntradaPatioRepository()).execute({
        ...actor(req),
        ibcId: String(req.params.id),
        origem: parsed.data.origem,
      });
      return res.status(201).json(entrada);
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao abrir entrada no pátio");
    }
  }

  static async cadastrarChegaramAMais(req: Request, res: Response): Promise<Response> {
    try {
      const cardId = req.params.cardId;
      if (!cardId) {
        return res.status(400).json({ error: "Card inválido.", code: "IBC_CHEGARAM_A_MAIS_NAO_ENCONTRADO" });
      }
      const parsed = IbcEntradaPatioHttpSchemas.cadastroChegaramAMais.safeParse(req.body ?? {});
      if (!parsed.success) throw invalidBody("IBC_CADASTRO_INVALID_BODY", parsed.error.format());
      const cadastrado = await new CadastrarIbcChegaramAMaisUseCase(
        new IbcConciliacaoRepository(),
        new IbcCadastroRepository(),
        new IbcProdutoRepository(),
        new ProdutoGrupoCatalogoRepository(),
        new AbrirEntradaPatioUseCase(new IbcEntradaPatioRepository()),
      ).execute({ cardId, ...actor(req), ...parsed.data });
      return res.status(201).json(cadastrado);
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao cadastrar o IBC de Chegaram a mais");
    }
  }

  static async vincularChecklist(req: Request, res: Response): Promise<Response> {
    try {
      const parsed = IbcEntradaPatioHttpSchemas.vincularChecklist.safeParse(req.body);
      if (!parsed.success) throw invalidBody("IBC_ENTRADA_CHECKLIST_INVALID_BODY", parsed.error.format());
      const vinculo = await new VincularChecklistEntradaPatioUseCase(new IbcEntradaPatioRepository()).execute({
        ...actor(req),
        ibcId: String(req.params.id),
        checklistModeloId: parsed.data.checklistModeloId,
      });
      return res.status(201).json({
        checklistModeloId: vinculo.checklistModeloId,
        situacao: vinculo.situacao,
        vinculadoPorId: vinculo.vinculadoPorId,
        vinculadoEm: vinculo.vinculadoEm.toISOString(),
      });
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao vincular checklist de entrada");
    }
  }

  static async concluir(req: Request, res: Response): Promise<Response> {
    try {
      const entrada = await new ConcluirEntradaPatioUseCase(new IbcEntradaPatioRepository()).execute({
        ...actor(req),
        ibcId: String(req.params.id),
      });
      return res.status(200).json(entrada);
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao concluir entrada no pátio");
    }
  }
}
