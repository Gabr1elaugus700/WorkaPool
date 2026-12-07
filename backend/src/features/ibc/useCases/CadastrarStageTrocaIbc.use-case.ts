import { Role } from "@prisma/client";
import { AppError } from "../../../utils/AppError";
import { assertCanFecharViagemIbc } from "../permissions/assertCanFecharViagemIbc";
import { IIbcCadastroRepository } from "../repositories/IIbcCadastroRepository";
import { IIbcConciliacaoRepository, StageTrocaParaCadastro } from "../repositories/IbcConciliacaoRepository";
import { CatalogoCadastroLookup, ProdutoCadastroLookup, resolverProdutoCadastroIbc } from "../services/resolverProdutoCadastroIbc";
import { AbrirEntradaPatioUseCase } from "./AbrirEntradaPatio.use-case";

export type CadastrarStageTrocaInput = {
  stageId: string;
  actorRole: Role;
  actorId: string;
  homologado: boolean;
  grupoCodigo?: string | null;
};

export type StageTrocaCadastrado = {
  stageId: string;
  ibcId: string;
  identificador: string;
};

function falha(statusCode: number, code: string, message: string, details?: unknown): never {
  throw new AppError({ statusCode, code, message, details });
}

/** A inspeção do stage só existe depois que o IBC foi cadastrado. */
export function ibcInspecionavelDoStage(stage: Pick<StageTrocaParaCadastro, "ibcCadastradoId">): string {
  if (!stage.ibcCadastradoId) {
    falha(409, "IBC_STAGE_SEM_CADASTRO", "Cadastre o container antes da inspeção");
  }
  return stage.ibcCadastradoId;
}

export class CadastrarStageTrocaIbcUseCase {
  constructor(
    private readonly conciliacoes: Pick<IIbcConciliacaoRepository, "findStage" | "vincularCadastroStage">,
    private readonly cadastro: Pick<IIbcCadastroRepository, "createNovoIbcs" | "softDelete">,
    private readonly produtos: ProdutoCadastroLookup,
    private readonly catalogo: CatalogoCadastroLookup,
    private readonly abrirEntrada: Pick<AbrirEntradaPatioUseCase, "execute">,
  ) {}

  async execute(input: CadastrarStageTrocaInput): Promise<StageTrocaCadastrado> {
    assertCanFecharViagemIbc(input.actorRole);
    const stage = await this.conciliacoes.findStage(input.stageId);
    if (!stage) falha(404, "IBC_STAGE_NAO_ENCONTRADO", "Stage de troca não encontrado", { stageId: input.stageId });
    if (stage.ibcCadastradoId) {
      falha(409, "IBC_STAGE_JA_CADASTRADO", "Este stage já tem container cadastrado", { stageId: stage.id });
    }
    const produto = await resolverProdutoCadastroIbc(
      { homologado: input.homologado, grupoCodigo: input.grupoCodigo },
      this.produtos,
      this.catalogo,
    );
    const [entrada] = await this.cadastro.createNovoIbcs({
      prefixo: produto.prefixo,
      tipoCadastro: "TROCA",
      aquisicao: "TROCA",
      aptidao: "INAPTO",
      motivoInaptidao: "AGUARDANDO_INSPECAO",
      custodia: "PATIO",
      dataLimite: null,
      primeiraInspecaoEm: null,
      produtoId: produto.produtoId,
      autorId: input.actorId,
    }, 1);
    if (!entrada) falha(500, "IBC_TROCA_SEM_ENTRADA", "Não foi possível cadastrar o container da troca");
    const vinculado = await this.conciliacoes.vincularCadastroStage(stage.id, entrada.id, stage.ibcId);
    if (!vinculado) {
      await this.cadastro.softDelete(entrada.id);
      falha(409, "IBC_STAGE_JA_CADASTRADO", "Este stage já tem container cadastrado", { stageId: stage.id });
    }
    await this.abrirEntrada.execute({
      actorRole: input.actorRole,
      actorId: input.actorId,
      ibcId: entrada.id,
      origem: "TROCA",
    });
    return { stageId: stage.id, ibcId: entrada.id, identificador: entrada.identificador };
  }

  async oferecerInspecao(stageId: string): Promise<{ ibcId: string }> {
    const stage = await this.conciliacoes.findStage(stageId);
    if (!stage) falha(404, "IBC_STAGE_NAO_ENCONTRADO", "Stage de troca não encontrado", { stageId });
    return { ibcId: ibcInspecionavelDoStage(stage) };
  }
}
