import { Request, Response } from "express";
import { respondAppError } from "./IbcController";
import { actor, invalidBody } from "./ibcControllerHelpers";
import { IbcExpedicaoRepository } from "../../repositories/IbcExpedicaoRepository";
import { IbcConciliacaoRepository } from "../../repositories/IbcConciliacaoRepository";
import { GetConciliacaoViagemUseCase } from "../../useCases/GetConciliacaoViagem.use-case";
import { SaveConciliacaoViagemUseCase } from "../../useCases/SaveConciliacaoViagem.use-case";
import { RegistrarTrocaIbcUseCase } from "../../useCases/RegistrarTrocaIbc.use-case";
import { FecharViagemIbcUseCase } from "../../useCases/FecharViagemIbc.use-case";
import { ReabrirViagemIbcUseCase } from "../../useCases/ReabrirViagemIbc.use-case";
import { CancelarInspecaoEntradaIbcUseCase } from "../../useCases/CancelarInspecaoEntradaIbc.use-case";
import { CadastrarStageTrocaIbcUseCase } from "../../useCases/CadastrarStageTrocaIbc.use-case";
import { ProdutoGrupoCatalogoRepository } from "../../repositories/ProdutoGrupoCatalogoRepository";
import { AbrirEntradaPatioUseCase } from "../../useCases/AbrirEntradaPatio.use-case";
import { IbcEntradaPatioRepository } from "../../repositories/IbcEntradaPatioRepository";
import { IbcSaldoRepository } from "../../repositories/IbcSaldoRepository";
import { IbcConciliacaoHttpSchemas } from "../schemas/IbcConciliacaoSchema";
import { IbcCadastroRepository } from "../../repositories/IbcCadastroRepository";
import { IbcProdutoRepository } from "../../repositories/IbcProdutoRepository";

export class IbcConciliacaoController {
  static async consultar(req: Request, res: Response): Promise<Response> {
    try {
      const codCar = Number(req.params.codCar);
      if (!Number.isFinite(codCar)) {
        return res.status(400).json({ error: "Código da carga inválido.", code: "IBC_COD_CAR_INVALID" });
      }
      const view = await new GetConciliacaoViagemUseCase(
        new IbcExpedicaoRepository(),
        new IbcConciliacaoRepository(),
      ).execute({ codCar, actorRole: actor(req).actorRole });
      return res.status(200).json(view);
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao consultar a conciliação da viagem");
    }
  }

  static async salvar(req: Request, res: Response): Promise<Response> {
    try {
      const codCar = Number(req.params.codCar);
      if (!Number.isFinite(codCar)) {
        return res.status(400).json({ error: "Código da carga inválido.", code: "IBC_COD_CAR_INVALID" });
      }
      const parsed = IbcConciliacaoHttpSchemas.salvar.safeParse(req.body ?? {});
      if (!parsed.success) throw invalidBody("IBC_CONCILIACAO_INVALID_BODY", parsed.error.format());
      const { actorRole, actorId } = actor(req);
      const view = await new SaveConciliacaoViagemUseCase(
        new IbcExpedicaoRepository(),
        new IbcConciliacaoRepository(),
      ).execute({
        codCar,
        actorRole,
        actorId,
        itens: parsed.data.itens ?? [],
        retornosSemId: parsed.data.retornosSemId ?? [],
        chegaramAMais: parsed.data.chegaramAMais,
      });
      return res.status(200).json(view);
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao salvar a conciliação da viagem");
    }
  }

  static async registrarTroca(req: Request, res: Response): Promise<Response> {
    try {
      const codCar = Number(req.params.codCar);
      if (!Number.isFinite(codCar)) {
        return res.status(400).json({ error: "Código da carga inválido.", code: "IBC_COD_CAR_INVALID" });
      }
      const parsed = IbcConciliacaoHttpSchemas.troca.safeParse(req.body);
      if (!parsed.success) throw invalidBody("IBC_TROCA_INVALID_BODY", parsed.error.format());
      const troca = await new RegistrarTrocaIbcUseCase(
        new IbcExpedicaoRepository(),
        new IbcConciliacaoRepository(),
        new IbcCadastroRepository(),
        new IbcProdutoRepository(),
      ).execute({ codCar, ...actor(req), ...parsed.data });
      return res.status(201).json(troca);
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao registrar a troca");
    }
  }

  static async cadastrarStage(req: Request, res: Response): Promise<Response> {
    try {
      const stageId = req.params.stageId;
      if (!stageId) {
        return res.status(400).json({ error: "Stage inválido.", code: "IBC_STAGE_NAO_ENCONTRADO" });
      }
      const parsed = IbcConciliacaoHttpSchemas.stage.safeParse(req.body ?? {});
      if (!parsed.success) throw invalidBody("IBC_TROCA_INVALID_BODY", parsed.error.format());
      const cadastrado = await new CadastrarStageTrocaIbcUseCase(
        new IbcConciliacaoRepository(),
        new IbcCadastroRepository(),
        new IbcProdutoRepository(),
        new ProdutoGrupoCatalogoRepository(),
        new AbrirEntradaPatioUseCase(new IbcEntradaPatioRepository()),
      ).execute({ stageId, ...actor(req), ...parsed.data });
      return res.status(201).json(cadastrado);
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao cadastrar o stage de troca");
    }
  }

  static async fecharViagem(req: Request, res: Response): Promise<Response> {
    try {
      const codCar = Number(req.params.codCar);
      if (!Number.isFinite(codCar)) {
        return res.status(400).json({ error: "Código da carga inválido.", code: "IBC_COD_CAR_INVALID" });
      }
      const parsed = IbcConciliacaoHttpSchemas.fechar.safeParse(req.body ?? {});
      if (!parsed.success) throw invalidBody("IBC_FECHAR_VIAGEM_INVALID_BODY", parsed.error.format());
      const { actorRole, actorId } = actor(req);
      const fechamento = await new FecharViagemIbcUseCase(
        new IbcExpedicaoRepository(),
        new IbcConciliacaoRepository(),
        new AbrirEntradaPatioUseCase(new IbcEntradaPatioRepository()),
        () => new Date(),
        undefined,
        new IbcSaldoRepository(),
      ).execute({
        codCar,
        actorRole,
        actorId,
        confirmacoes: parsed.data.confirmacoes?.map((item) => item.numPed),
      });
      return res.status(200).json(fechamento);
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao fechar a viagem");
    }
  }

  static async reabrirViagem(req: Request, res: Response): Promise<Response> {
    try {
      const codCar = Number(req.params.codCar);
      if (!Number.isFinite(codCar)) {
        return res.status(400).json({ error: "Código da carga inválido.", code: "IBC_COD_CAR_INVALID" });
      }
      const parsed = IbcConciliacaoHttpSchemas.reabrir.safeParse(req.body ?? {});
      if (!parsed.success) throw invalidBody("IBC_REABRIR_VIAGEM_INVALID_BODY", parsed.error.format());
      const { actorRole } = actor(req);
      const reabertura = await new ReabrirViagemIbcUseCase(
        new IbcExpedicaoRepository(),
        new IbcConciliacaoRepository(),
      ).execute({ codCar, actorRole });
      return res.status(200).json(reabertura);
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao reabrir a viagem");
    }
  }

  static async cancelarInspecaoEntrada(req: Request, res: Response): Promise<Response> {
    try {
      const codCar = Number(req.params.codCar);
      if (!Number.isFinite(codCar)) {
        return res.status(400).json({ error: "Código da carga inválido.", code: "IBC_COD_CAR_INVALID" });
      }
      const parsed = IbcConciliacaoHttpSchemas.cancelarInspecaoEntrada.safeParse(req.body ?? {});
      if (!parsed.success) {
        return res.status(400).json({
          error: "Confirme o cancelamento da inspeção e da entrada",
          code: "IBC_CANCELAR_INSPECAO_ENTRADA_CONFIRMACAO",
          details: parsed.error.format(),
        });
      }
      const { actorRole } = actor(req);
      const cancelamento = await new CancelarInspecaoEntradaIbcUseCase(
        new IbcExpedicaoRepository(),
        new IbcConciliacaoRepository(),
      ).execute({ codCar, actorRole, confirmado: parsed.data.confirmado });
      return res.status(200).json(cancelamento);
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao cancelar a inspeção e a entrada");
    }
  }
}
