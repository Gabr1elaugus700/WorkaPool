import { Request, Response } from "express";
import { AppError } from "../../../../utils/AppError";
import { CreateAlocacaoIbcSchema } from "../schemas/CreateAlocacaoIbcSchema";
import { FecharExpedicaoIbcSchema } from "../schemas/FecharExpedicaoIbcSchema";
import {
  IbcCadastroHttpSchemas,
} from "../schemas/IbcCadastroSchema";
import { CreateAlocacaoIbcUseCase } from "../../useCases/CreateAlocacaoIbc.use-case";
import { RemoveAlocacaoIbcUseCase } from "../../useCases/RemoveAlocacaoIbc.use-case";
import { FecharExpedicaoIbcUseCase } from "../../useCases/FecharExpedicaoIbc.use-case";
import { ListCargasExpedicaoUseCase } from "../../useCases/ListCargasExpedicao.use-case";
import { ListCargasEmViagemUseCase } from "../../useCases/ListCargasEmViagem.use-case";
import { ListCargasAguardandoEntradaPatioUseCase } from "../../useCases/ListCargasAguardandoEntradaPatio.use-case";
import { IbcExpedicaoRepository } from "../../repositories/IbcExpedicaoRepository";
import { IbcConciliacaoRepository } from "../../repositories/IbcConciliacaoRepository";
import { IbcEntradaPatioRepository } from "../../repositories/IbcEntradaPatioRepository";
import { actor } from "./ibcControllerHelpers";
import { GetRelatorioViagemUseCase } from "../../useCases/GetRelatorioViagem.use-case";
import { GetCargaExpedicaoDetailUseCase } from "../../useCases/GetCargaExpedicaoDetail.use-case";
import { ListContainersCargaUseCase } from "../../useCases/ListContainersCarga.use-case";
import { CreateNovoIbcUseCase } from "../../useCases/CreateNovoIbc.use-case";
import { CreateLoteIbcUseCase } from "../../useCases/CreateLoteIbc.use-case";
import { ListIbcPoolUseCase } from "../../useCases/ListIbcPool.use-case";
import { ListIbcAlertsUseCase } from "../../useCases/ListIbcAlerts.use-case";
import { PatchIbcDataLimiteUseCase } from "../../useCases/PatchIbcDataLimite.use-case";
import { SoftDeleteIbcUseCase } from "../../useCases/SoftDeleteIbc.use-case";
import { IbcCadastroRepository } from "../../repositories/IbcCadastroRepository";
import { IbcInspecaoRepository } from "../../repositories/IbcInspecaoRepository";
import { IbcProdutoRepository } from "../../repositories/IbcProdutoRepository";
import { ProdutoGrupoCatalogoRepository } from "../../repositories/ProdutoGrupoCatalogoRepository";
import { createSapiensSaldoIbcErpPort } from "../../adapters/createSapiensSaldoIbcErpPort";
import { ibcSseGateway } from "../../realtime/ibcSseGateway";
import { IbcProdutoConfiguracaoUseCase } from "../../useCases/IbcProdutoConfiguracao.use-case";
import { ConvertIbcHomologacaoUseCase } from "../../useCases/ConvertIbcHomologacao.use-case";
import { ChangeIbcProdutoUseCase } from "../../useCases/ChangeIbcProduto.use-case";
import { ListIbcHistoricoUseCase } from "../../useCases/ListIbcHistorico.use-case";

export function respondAppError(res: Response, err: unknown, fallbackMessage: string): Response {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
      details: err.details,
    });
  }
  const message = err instanceof Error ? err.message : fallbackMessage;
  return res.status(500).json({ error: message });
}

function cadastroRepository(): IbcCadastroRepository {
  return new IbcCadastroRepository();
}

function produtoRepository(): IbcProdutoRepository {
  return new IbcProdutoRepository();
}

function configUseCase(): IbcProdutoConfiguracaoUseCase {
  return new IbcProdutoConfiguracaoUseCase(produtoRepository(), new ProdutoGrupoCatalogoRepository());
}

function requireActor(req: Request): NonNullable<Request["user"]> {
  if (!req.user) {
    throw new AppError({ message: "Usuário não autenticado", statusCode: 401, code: "IBC_ACTOR_REQUIRED" });
  }
  return req.user;
}

export class IbcController {
  static async createNovoIbc(req: Request, res: Response): Promise<Response> {
    try {
      const body = IbcCadastroHttpSchemas.createNovo.shape.body.parse(req.body);
      const useCase = new CreateNovoIbcUseCase(
        cadastroRepository(),
        produtoRepository(),
        new ProdutoGrupoCatalogoRepository(),
      );
      const ibc = await useCase.execute({
        dataLimite: body.dataLimite,
        homologado: body.homologado,
        grupoCodigo: body.grupoCodigo,
        autorId: requireActor(req).id,
      });
      return res.status(201).json(ibc);
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao cadastrar IBC");
    }
  }

  static async createLoteIbc(req: Request, res: Response): Promise<Response> {
    try {
      const body = IbcCadastroHttpSchemas.createLote.shape.body.parse(req.body);
      const useCase = new CreateLoteIbcUseCase(
        cadastroRepository(),
        produtoRepository(),
        new ProdutoGrupoCatalogoRepository(),
        createSapiensSaldoIbcErpPort(),
      );
      const result = await useCase.execute({
        quantidade: body.quantidade,
        dataLimite: body.dataLimite,
        numeroNf: body.numeroNf,
        homologado: body.homologado,
        grupoCodigo: body.grupoCodigo,
        autorId: requireActor(req).id,
      });
      return res.status(201).json(result);
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao cadastrar lote de IBC");
    }
  }

  static async listPool(req: Request, res: Response): Promise<Response> {
    try {
      const incluirBaixados =
        String(req.query.incluirBaixados ?? "").toLowerCase() === "true";
      const useCase = new ListIbcPoolUseCase(cadastroRepository());
      const ibcs = await useCase.execute({ incluirBaixados });
      return res.status(200).json(ibcs);
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao listar pool de IBC");
    }
  }

  static async listHistorico(req: Request, res: Response): Promise<Response> {
    try {
      const id = String(req.params.id ?? "").trim();
      if (!id) {
        return res.status(400).json({
          error: "ID do IBC é obrigatório",
          code: "IBC_ID_REQUIRED",
        });
      }

      const useCase = new ListIbcHistoricoUseCase(cadastroRepository());
      const historico = await useCase.execute(id);
      return res.status(200).json(historico);
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao listar histórico do IBC");
    }
  }

  static async listAlerts(_req: Request, res: Response): Promise<Response> {
    try {
      const useCase = new ListIbcAlertsUseCase(cadastroRepository(), new IbcInspecaoRepository());
      const alerts = await useCase.execute();
      return res.status(200).json(alerts);
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao listar alertas de IBC");
    }
  }

  static async patchDataLimite(req: Request, res: Response): Promise<Response> {
    try {
      const id = String(req.params.id ?? "").trim();
      if (!id) {
        return res.status(400).json({
          error: "ID do IBC é obrigatório",
          code: "IBC_ID_REQUIRED",
        });
      }

      const parsed = IbcCadastroHttpSchemas.patchDataLimite.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: "Dados inválidos para atualização de data limite",
          code: "IBC_PATCH_INVALID_BODY",
          details: parsed.error.format(),
        });
      }

      const useCase = new PatchIbcDataLimiteUseCase(cadastroRepository());
      const ibc = await useCase.execute({
        id,
        dataLimite: parsed.data.dataLimite,
        identificador: parsed.data.identificador,
      });
      return res.status(200).json(ibc);
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao atualizar data limite do IBC");
    }
  }

  static async softDelete(req: Request, res: Response): Promise<Response> {
    try {
      const id = String(req.params.id ?? "").trim();
      if (!id) {
        return res.status(400).json({
          error: "ID do IBC é obrigatório",
          code: "IBC_ID_REQUIRED",
        });
      }

      const useCase = new SoftDeleteIbcUseCase(cadastroRepository());
      const ibc = await useCase.execute({ id });
      return res.status(200).json(ibc);
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao baixar IBC");
    }
  }

  static streamEvents(req: Request, res: Response): void {
    res.status(200);
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders();
    res.write(": connected\n\n");

    const removeClient = ibcSseGateway.addClient(res);
    req.on("close", removeClient);
  }

  static async listCargasExpedicao(
    _req: Request,
    res: Response,
  ): Promise<Response> {
    try {
      const useCase = new ListCargasExpedicaoUseCase(new IbcExpedicaoRepository());
      const result = await useCase.execute();
      return res.status(200).json(result);
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao listar cargas de expedição IBC");
    }
  }

  static async listCargasEmViagem(
    _req: Request,
    res: Response,
  ): Promise<Response> {
    try {
      const useCase = new ListCargasEmViagemUseCase(new IbcExpedicaoRepository());
      const result = await useCase.execute();
      return res.status(200).json(result);
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao listar cargas IBC em viagem");
    }
  }

  static async listCargasAguardandoEntrada(
    req: Request,
    res: Response,
  ): Promise<Response> {
    try {
      const useCase = new ListCargasAguardandoEntradaPatioUseCase(
        new IbcExpedicaoRepository(),
        new IbcEntradaPatioRepository(),
        new IbcConciliacaoRepository(),
      );
      const result = await useCase.execute(actor(req).actorRole);
      return res.status(200).json(result);
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao listar cargas aguardando entrada no pátio");
    }
  }

  static async getRelatorioViagem(
    req: Request,
    res: Response,
  ): Promise<Response> {
    try {
      const codCar = Number(req.params.codCar);
      if (!Number.isFinite(codCar)) {
        return res.status(400).json({
          error: "Código da carga inválido.",
          code: "IBC_COD_CAR_INVALID",
        });
      }

      const useCase = new GetRelatorioViagemUseCase(
        new IbcExpedicaoRepository(),
        new ProdutoGrupoCatalogoRepository(),
      );
      const relatorio = await useCase.execute({ codCar });
      return res.status(200).json(relatorio);
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao montar relatório de viagem");
    }
  }

  static async getCargaExpedicaoDetail(
    req: Request,
    res: Response,
  ): Promise<Response> {
    try {
      const codCar = Number(req.params.codCar);
      if (!Number.isFinite(codCar)) {
        return res.status(400).json({
          error: "Código da carga inválido.",
          code: "IBC_COD_CAR_INVALID",
        });
      }

      const useCase = new GetCargaExpedicaoDetailUseCase(
        new IbcExpedicaoRepository(),
        new IbcProdutoRepository(),
      );
      const detail = await useCase.execute({ codCar });
      return res.status(200).json(detail);
    } catch (err: unknown) {
      return respondAppError(
        res,
        err,
        "Erro ao obter detalhe de preparação IBC",
      );
    }
  }

  static async listContainersCarga(
    req: Request,
    res: Response,
  ): Promise<Response> {
    try {
      const codCar = Number(req.params.codCar);
      if (!Number.isFinite(codCar)) {
        return res.status(400).json({
          error: "Código da carga inválido.",
          code: "IBC_COD_CAR_INVALID",
        });
      }

      const useCase = new ListContainersCargaUseCase(
        new IbcExpedicaoRepository(),
        new IbcProdutoRepository(),
        new IbcProdutoRepository(),
        () => new Date(),
        new ProdutoGrupoCatalogoRepository(),
      );
      const paleta = await useCase.execute({ codCar });
      return res.status(200).json(paleta);
    } catch (err: unknown) {
      return respondAppError(
        res,
        err,
        "Erro ao listar containers da preparação IBC",
      );
    }
  }

  static async createAlocacao(req: Request, res: Response): Promise<Response> {
    try {
      const parsed = CreateAlocacaoIbcSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: "Dados inválidos para alocação IBC",
          code: "IBC_ALOCACAO_INVALID_BODY",
          details: parsed.error.format(),
        });
      }

      const alocadoPorId = req.user?.id;
      if (!alocadoPorId) {
        return res.status(401).json({
          error: "Usuário não autenticado",
          code: "IBC_ALOCADO_POR_REQUIRED",
        });
      }

      const useCase = new CreateAlocacaoIbcUseCase(
        new IbcExpedicaoRepository(),
        new IbcProdutoRepository(),
      );
      const result = await useCase.execute({
        ...parsed.data,
        alocadoPorId,
      });

      return res.status(201).json({
        message: "IBC alocado com sucesso",
        alocacao: result.alocacao,
        quantidadeAlocada: result.quantidadeAlocada,
        quantidadeEsperadaTotal: result.quantidadeEsperadaTotal,
        avisos: result.avisos,
      });
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao alocar IBC");
    }
  }

  static async removeAlocacao(req: Request, res: Response): Promise<Response> {
    try {
      const alocacaoId = String(req.params.id ?? "").trim();
      if (!alocacaoId) {
        return res.status(400).json({
          error: "ID da alocação é obrigatório",
          code: "IBC_ALOCACAO_ID_REQUIRED",
        });
      }

      const useCase = new RemoveAlocacaoIbcUseCase(new IbcExpedicaoRepository());
      const result = await useCase.execute({ alocacaoId });

      return res.status(200).json({
        message: "Alocação removida com sucesso",
        ...result,
      });
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao remover alocação IBC");
    }
  }

  static async fecharExpedicao(req: Request, res: Response): Promise<Response> {
    try {
      const parsed = FecharExpedicaoIbcSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: "Código da carga é obrigatório",
          code: "IBC_COD_CAR_REQUIRED",
          details: parsed.error.format(),
        });
      }

      const fechadoPorId = req.user?.id;
      if (!fechadoPorId) {
        return res.status(401).json({
          error: "Usuário não autenticado",
          code: "IBC_FECHADO_POR_REQUIRED",
        });
      }

      const useCase = new FecharExpedicaoIbcUseCase(new IbcExpedicaoRepository());
      const result = await useCase.execute({
        codCar: parsed.data.codCar,
        fechadoPorId,
      });

      return res.status(201).json({
        message: "Expedição IBC fechada com sucesso",
        expedicao: result.expedicao,
        ibcsEmViagem: result.ibcsEmViagem,
      });
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao fechar expedição IBC");
    }
  }

  static async listProdutoConfig(req: Request, res: Response): Promise<Response> {
    try {
      const lista = await configUseCase().list(requireActor(req).role);
      return res.status(200).json(lista);
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao listar configuração de produto");
    }
  }

  static async saveProdutoGrupo(req: Request, res: Response): Promise<Response> {
    try {
      const body = req.body as { sigla?: string; corHex?: string };
      const grupo = await configUseCase().saveGrupo({
        role: requireActor(req).role,
        grupoCodigo: String(req.params.grupoCodigo ?? ""),
        sigla: String(body?.sigla ?? ""),
        corHex: String(body?.corHex ?? ""),
      });
      return res.status(200).json(grupo);
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao gravar configuração de produto");
    }
  }

  static async saveProdutoUniversal(req: Request, res: Response): Promise<Response> {
    try {
      const body = req.body as { corHex?: string };
      const universal = await configUseCase().saveUniversal({
        role: requireActor(req).role,
        corHex: String(body?.corHex ?? ""),
      });
      return res.status(200).json(universal);
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao gravar configuração universal");
    }
  }

  static async convertToNaoHomologado(
    req: Request,
    res: Response,
  ): Promise<Response> {
    try {
      const id = String(req.params.id ?? "").trim();
      if (!id) {
        return res.status(400).json({
          error: "ID do IBC é obrigatório",
          code: "IBC_ID_REQUIRED",
        });
      }

      const parsed = IbcCadastroHttpSchemas.convertToNaoHomologado.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: "Confirmação obrigatória para converter IBC",
          code: "IBC_STATUS_CONFIRMATION_REQUIRED",
          details: parsed.error.format(),
        });
      }

      const actorId = req.user?.id;
      if (!actorId) {
        return res.status(401).json({
          error: "Usuário não autenticado",
          code: "IBC_ACTOR_REQUIRED",
        });
      }

      const useCase = new ConvertIbcHomologacaoUseCase(
        cadastroRepository(),
        produtoRepository(),
        new ProdutoGrupoCatalogoRepository(),
      );
      const converted = await useCase.execute({
        sourceIbcId: id,
        actorId,
        observation: parsed.data.observacao ?? null,
        destino: parsed.data.destino,
        grupoCodigo: parsed.data.grupoCodigo ?? null,
      });
      return res.status(201).json(converted);
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao converter IBC para não homologado");
    }
  }

  static async changeProduto(req: Request, res: Response): Promise<Response> {
    try {
      const id = String(req.params.id ?? "").trim();
      if (!id) {
        return res.status(400).json({
          error: "ID do IBC é obrigatório",
          code: "IBC_ID_REQUIRED",
        });
      }

      const parsed = IbcCadastroHttpSchemas.changeProduto.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: "Confirmação obrigatória para mudança de produto",
          code: "IBC_PRODUCT_CHANGE_CONFIRMATION_REQUIRED",
          details: parsed.error.format(),
        });
      }

      const actorId = req.user?.id;
      if (!actorId) {
        return res.status(401).json({
          error: "Usuário não autenticado",
          code: "IBC_ACTOR_REQUIRED",
        });
      }

      const useCase = new ChangeIbcProdutoUseCase(
        cadastroRepository(),
        produtoRepository(),
      );
      const converted = await useCase.execute({
        sourceIbcId: id,
        targetProdutoId: parsed.data.produtoId,
        actorId,
        observation: parsed.data.observacao ?? null,
      });
      return res.status(201).json(converted);
    } catch (err: unknown) {
      return respondAppError(res, err, "Erro ao alterar produto do IBC");
    }
  }
}
