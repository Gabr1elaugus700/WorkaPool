import { Role } from "@prisma/client";
import { AppError } from "../../../utils/AppError";
import { assertCanCancelarInspecaoEntradaIbc } from "../permissions/assertCanCancelarInspecaoEntradaIbc";
import {
  EntradaParaReabrir,
  FotoParaReabrirViagem,
  IIbcConciliacaoRepository,
} from "../repositories/IbcConciliacaoRepository";
import { IIbcExpedicaoRepository } from "../repositories/IIbcExpedicaoRepository";
import { entradasDesteFechamento } from "../services/entradasDesteFechamento";
import { loadCargaFotoExpedicao } from "./loadCargaFotoExpedicao";

export type CancelarInspecaoEntradaIbcResult = {
  codCar: number;
  expedicaoIbcId: string;
};

export class CancelarInspecaoEntradaIbcUseCase {
  constructor(
    private readonly expedicoes: IIbcExpedicaoRepository,
    private readonly conciliacoes: IIbcConciliacaoRepository,
  ) {}

  async execute(input: {
    codCar: number;
    actorRole: Role;
    confirmado: boolean;
  }): Promise<CancelarInspecaoEntradaIbcResult> {
    if (input.confirmado !== true) {
      throw new AppError({
        message: "Confirme o cancelamento da inspeção e da entrada",
        statusCode: 400,
        code: "IBC_CANCELAR_INSPECAO_ENTRADA_CONFIRMACAO",
      });
    }
    assertCanCancelarInspecaoEntradaIbc(input.actorRole);
    const { carga } = await loadCargaFotoExpedicao(this.expedicoes, input.codCar);
    const expedicao = await this.conciliacoes.findPorCarga(carga.id);
    if (!expedicao?.viagemFechadaEm) {
      throw new AppError({
        message: "A viagem não está fechada",
        statusCode: 409,
        code: "IBC_VIAGEM_NAO_FECHADA",
        details: { codCar: input.codCar },
      });
    }
    const foto = await this.conciliacoes.carregarParaReabrir(expedicao.id);
    const entradas = entradasDesteFechamento(foto, expedicao.viagemFechadaEm);
    const gravado = await this.conciliacoes.cancelarInspecaoEntrada({
      expedicaoId: expedicao.id,
      entradaIds: entradas.map((entrada) => entrada.id),
      ibcIdsDevolverEntrada: ibcsParaDevolverAEntrada(foto, entradas),
    });
    if (gravado === "aberta") {
      throw new AppError({
        message: "A viagem não está fechada",
        statusCode: 409,
        code: "IBC_VIAGEM_NAO_FECHADA",
        details: { codCar: input.codCar },
      });
    }
    return { codCar: carga.codCar, expedicaoIbcId: expedicao.id };
  }
}

function ibcsParaDevolverAEntrada(
  foto: FotoParaReabrirViagem,
  entradas: readonly EntradaParaReabrir[],
): string[] {
  const ids: string[] = [];
  for (const entrada of entradas) {
    if (entrada.status !== "CONCLUIDA") continue;
    const container = foto.containers.find((item) => item.ibcId === entrada.ibcId);
    if (container?.custodia === "PATIO") ids.push(entrada.ibcId);
  }
  return ids;
}
