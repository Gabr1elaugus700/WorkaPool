import { Role } from "@prisma/client";
import { AppError } from "../../../utils/AppError";
import { assertCanReabrirViagemIbc } from "../permissions/assertCanReabrirViagemIbc";
import {
  ContainerParaReabrir,
  EfeitoReaberturaIbc,
  FotoParaReabrirViagem,
  IIbcConciliacaoRepository,
} from "../repositories/IbcConciliacaoRepository";
import { IIbcExpedicaoRepository } from "../repositories/IIbcExpedicaoRepository";
import { isDataLimiteDue } from "../utils/ibcDataLimite";
import { loadCargaFotoExpedicao } from "./loadCargaFotoExpedicao";

export type ReabrirViagemIbcResult = {
  codCar: number;
  expedicaoIbcId: string;
};

export class ReabrirViagemIbcUseCase {
  constructor(
    private readonly expedicoes: IIbcExpedicaoRepository,
    private readonly conciliacoes: IIbcConciliacaoRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute(input: {
    codCar: number;
    actorRole: Role;
    actorId: string;
  }): Promise<ReabrirViagemIbcResult> {
    assertCanReabrirViagemIbc(input.actorRole);
    const { carga } = await loadCargaFotoExpedicao(this.expedicoes, input.codCar);
    const expedicao = await this.conciliacoes.findPorCarga(carga.id);
    if (!expedicao) {
      throw new AppError({
        message: `Carga ${input.codCar} não tem expedição IBC fechada`,
        statusCode: 409,
        code: "IBC_EXPEDICAO_AUSENTE",
        details: { codCar: input.codCar },
      });
    }
    if (!expedicao.viagemFechadaEm) {
      throw new AppError({
        message: "A viagem não está fechada",
        statusCode: 409,
        code: "IBC_VIAGEM_NAO_FECHADA",
        details: { codCar: input.codCar },
      });
    }
    const foto = await this.conciliacoes.carregarParaReabrir(expedicao.id);
    if (foraDoRecorte(foto)) {
      throw new AppError({
        message: "Esta reabertura ainda não cobre Ficou, Troca, Chegaram a mais ou Stage de troca",
        statusCode: 409,
        code: "IBC_REABERTURA_FORA_DO_RECORTE",
        details: { codCar: input.codCar },
      });
    }
    const fechadaEm = expedicao.viagemFechadaEm;
    const efeitos = efeitosRetornou(foto, this.now());
    const ibcIds = new Set(efeitos.map((efeito) => efeito.ibcId));
    const entradasDesteFechamento = foto.entradas.filter((entrada) => (
      ibcIds.has(entrada.ibcId)
      && entrada.origem === "RETORNO"
      && entrada.abertoEm.getTime() >= fechadaEm.getTime()
    ));
    if (entradasDesteFechamento.some((entrada) => entrada.status === "CONCLUIDA")) {
      throw new AppError({
        message: "Uma entrada deste fechamento já foi concluída",
        statusCode: 409,
        code: "IBC_REABERTURA_ENTRADA_CONCLUIDA",
        details: { codCar: input.codCar },
      });
    }
    const entradaIds = entradasDesteFechamento.map((entrada) => entrada.id);
    await this.conciliacoes.reabrirViagem({
      expedicaoId: expedicao.id,
      codCar: carga.codCar,
      entradaIds,
      efeitos,
    });
    return { codCar: carga.codCar, expedicaoIbcId: expedicao.id };
  }
}

function foraDoRecorte(foto: FotoParaReabrirViagem): boolean {
  if (foto.chegaramAMais > 0 || foto.quantidadeLinhasChegaramAMais > 0 || foto.quantidadeStages > 0) {
    return true;
  }
  return foto.marcas.some((marca) => marca.destino !== "RETORNOU");
}

function efeitosRetornou(foto: FotoParaReabrirViagem, now: Date): EfeitoReaberturaIbc[] {
  const porAlocacao = new Map(foto.containers.map((container) => [container.alocacaoIbcId, container]));
  return foto.marcas
    .filter((marca) => marca.destino === "RETORNOU")
    .map((marca) => {
      const container = porAlocacao.get(marca.alocacaoIbcId);
      if (!container) {
        throw new AppError({
          message: "Container da marca não encontrado para reabrir a viagem",
          statusCode: 404,
          code: "IBC_NOT_FOUND",
          details: { alocacaoIbcId: marca.alocacaoIbcId },
        });
      }
      return efeitoDoRetorno(container, now);
    });
}

function efeitoDoRetorno(container: ContainerParaReabrir, now: Date): EfeitoReaberturaIbc {
  const vencida = container.dataLimite != null && isDataLimiteDue(container.dataLimite, now);
  if (container.motivoInaptidao === "DATA_LIMITE" || vencida) {
    return {
      ibcId: container.ibcId,
      alocacaoIbcId: container.alocacaoIbcId,
      aptidao: "INAPTO",
      motivoInaptidao: "DATA_LIMITE",
    };
  }
  return {
    ibcId: container.ibcId,
    alocacaoIbcId: container.alocacaoIbcId,
    aptidao: "APTO",
    motivoInaptidao: null,
  };
}
