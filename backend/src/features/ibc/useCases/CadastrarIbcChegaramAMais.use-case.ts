import { Role } from "@prisma/client";
import { AppError } from "../../../utils/AppError";
import { assertCanOperarEntradaPatio } from "../permissions/assertCanOperarEntradaPatio";
import { IIbcCadastroRepository } from "../repositories/IIbcCadastroRepository";
import {
  CardChegaramAMaisParaCadastro,
  IIbcConciliacaoRepository,
} from "../repositories/IbcConciliacaoRepository";
import {
  CatalogoCadastroLookup,
  ProdutoCadastroLookup,
  resolverProdutoCadastroIbc,
} from "../services/resolverProdutoCadastroIbc";
import { AbrirEntradaPatioUseCase } from "./AbrirEntradaPatio.use-case";

export type CadastrarIbcChegaramAMaisInput = {
  cardId: string;
  actorRole: Role;
  actorId: string;
  dataLimite: Date;
  homologado: boolean;
  grupoCodigo?: string | null;
};

export type IbcChegaramAMaisCadastrado = {
  cardId: string;
  ibcId: string;
  identificador: string;
  entradaPatioIbcId: string;
};

type CardsChegaramAMais = Pick<IIbcConciliacaoRepository, "findCardChegaramAMais" | "resolverCadastroNovo">;

function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function falha(statusCode: number, code: string, message: string, details?: unknown): never {
  throw new AppError({ statusCode, code, message, details });
}

/** Cadastro de IBC novo no card anônimo, sem origem e sem fechar Abertura. */
export class CadastrarIbcChegaramAMaisUseCase {
  constructor(
    private readonly cards: CardsChegaramAMais,
    private readonly cadastro: Pick<IIbcCadastroRepository, "createNovoIbcs" | "softDelete">,
    private readonly produtos: ProdutoCadastroLookup,
    private readonly catalogo: CatalogoCadastroLookup,
    private readonly abrirEntrada: Pick<AbrirEntradaPatioUseCase, "execute">,
  ) {}

  async execute(input: CadastrarIbcChegaramAMaisInput): Promise<IbcChegaramAMaisCadastrado> {
    assertCanOperarEntradaPatio(input.actorRole);
    const card = await this.exigirCardAberto(input.cardId);
    this.exigirDataLimite(input.dataLimite);
    const produto = await resolverProdutoCadastroIbc(
      { homologado: input.homologado, grupoCodigo: input.grupoCodigo },
      this.produtos,
      this.catalogo,
    );
    const [nascido] = await this.cadastro.createNovoIbcs({
      prefixo: produto.prefixo,
      tipoCadastro: "NOVO",
      aptidao: "APTO",
      motivoInaptidao: null,
      custodia: "PATIO",
      dataLimite: input.dataLimite,
      primeiraInspecaoEm: null,
      produtoId: produto.produtoId,
      autorId: input.actorId,
    }, 1);
    if (!nascido) falha(500, "IBC_CADASTRO_SEM_IBC", "Não foi possível cadastrar o IBC");
    const entrada = await this.abrirEntradaDoCard(input, nascido.id);
    const resolvido = await this.cards.resolverCadastroNovo(card.id, nascido.id, entrada.id);
    if (!resolvido) {
      await this.cadastro.softDelete(nascido.id);
      falha(409, "IBC_CHEGARAM_A_MAIS_JA_RESOLVIDO", "Este Chegaram a mais já foi resolvido", { cardId: card.id });
    }
    return {
      cardId: card.id,
      ibcId: nascido.id,
      identificador: nascido.identificador,
      entradaPatioIbcId: entrada.id,
    };
  }

  private async abrirEntradaDoCard(
    input: CadastrarIbcChegaramAMaisInput,
    ibcId: string,
  ): Promise<{ id: string }> {
    try {
      return await this.abrirEntrada.execute({
        actorRole: input.actorRole,
        actorId: input.actorId,
        ibcId,
        origem: "CHEGARAM_A_MAIS",
      });
    } catch (error) {
      await this.cadastro.softDelete(ibcId);
      throw error;
    }
  }

  private async exigirCardAberto(cardId: string): Promise<CardChegaramAMaisParaCadastro> {
    const card = await this.cards.findCardChegaramAMais(cardId);
    if (!card) {
      falha(404, "IBC_CHEGARAM_A_MAIS_NAO_ENCONTRADO", "Card de Chegaram a mais não encontrado", { cardId });
    }
    if (card.resolucao != null) {
      falha(409, "IBC_CHEGARAM_A_MAIS_JA_RESOLVIDO", "Este Chegaram a mais já foi resolvido", { cardId: card.id });
    }
    return card;
  }

  private exigirDataLimite(dataLimite: Date): void {
    const today = startOfUtcDay(new Date());
    if (startOfUtcDay(dataLimite) < today) {
      falha(400, "IBC_DATA_LIMITE_INVALIDA", "Data limite deve ser hoje ou uma data futura", { dataLimite });
    }
  }
}
