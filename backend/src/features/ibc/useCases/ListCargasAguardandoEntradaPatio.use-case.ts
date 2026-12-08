import type { Role } from "@prisma/client";
import { assertCanOperarEntradaPatio } from "../permissions/assertCanOperarEntradaPatio";
import { IIbcEntradaPatioRepository } from "../repositories/IIbcEntradaPatioRepository";
import { IIbcExpedicaoRepository } from "../repositories/IIbcExpedicaoRepository";
import { IbcNoClienteLido, StageTrocaPendente } from "../repositories/IbcConciliacaoRepository";
import {
  anexarSugestoesStageEntrada,
  SugestaoIbcCliente,
} from "../services/anexarSugestoesStageEntrada";
import { EntradaPatioFilaItem } from "../types/IbcEntradaPatio.types";

export type StageAguardandoEntrada = StageTrocaPendente & {
  sugestoes: SugestaoIbcCliente[];
};

export type CargaAguardandoEntradaListaItem = {
  codCar: number;
  destino: string;
  situacao: string;
  previsaoSaida: Date;
  viagemFechadaEm: Date;
  quantidadeIbcs: number;
  entradas: EntradaPatioFilaItem[];
  stages: StageAguardandoEntrada[];
};

export type ListCargasAguardandoEntradaResult = {
  cargas: CargaAguardandoEntradaListaItem[];
};

export class ListCargasAguardandoEntradaPatioUseCase {
  private readonly expedicoes: Pick<IIbcExpedicaoRepository, "listCargasAguardandoEntrada">;
  private readonly entradas: Pick<IIbcEntradaPatioRepository, "listPendentes">;

  private readonly stages: {
    listStagesSemCadastro(): Promise<StageTrocaPendente[]>;
    listIbcsNoCliente(codClis: readonly string[]): Promise<IbcNoClienteLido[]>;
  };

  constructor(
    expedicoes: Pick<IIbcExpedicaoRepository, "listCargasAguardandoEntrada">,
    entradas: Pick<IIbcEntradaPatioRepository, "listPendentes">,
    stages: {
      listStagesSemCadastro(): Promise<StageTrocaPendente[]>;
      listIbcsNoCliente(codClis: readonly string[]): Promise<IbcNoClienteLido[]>;
    } = {
      listStagesSemCadastro: async () => [],
      listIbcsNoCliente: async () => [],
    },
  ) {
    this.expedicoes = expedicoes;
    this.entradas = entradas;
    this.stages = stages;
  }

  async execute(actorRole: Role): Promise<ListCargasAguardandoEntradaResult> {
    assertCanOperarEntradaPatio(actorRole);
    const [cargas, fila, stagesSemSugestao] = await Promise.all([
      this.expedicoes.listCargasAguardandoEntrada(),
      this.entradas.listPendentes(),
      this.stages.listStagesSemCadastro(),
    ]);
    const codClis = codClisDosStages(stagesSemSugestao);
    const ibcsNoCliente = codClis.length === 0 ? [] : await this.stages.listIbcsNoCliente(codClis);
    const stages = anexarSugestoesStageEntrada(stagesSemSugestao, ibcsNoCliente);
    const porIbc = new Map(fila.map((item) => [item.ibcId, item]));
    const porCarga = new Map<number, CargaAguardandoEntradaListaItem>();

    for (const carga of cargas) {
      const entradas = carga.ibcIdsPendentes.flatMap((ibcId) => {
        const item = porIbc.get(ibcId);
        return item ? [item] : [];
      });
      if (entradas.length === 0) continue;
      porCarga.set(carga.codCar, {
        codCar: carga.codCar,
        destino: carga.destino,
        situacao: carga.situacao,
        previsaoSaida: carga.previsaoSaida,
        viagemFechadaEm: carga.viagemFechadaEm,
        quantidadeIbcs: entradas.length,
        entradas,
        stages: [],
      });
    }

    for (const stage of stages) {
      const atual = porCarga.get(stage.codCar);
      if (atual) {
        atual.stages.push(stage);
        atual.quantidadeIbcs += 1;
        continue;
      }
      porCarga.set(stage.codCar, {
        codCar: stage.codCar,
        destino: stage.destino,
        situacao: stage.situacao,
        previsaoSaida: stage.previsaoSaida,
        viagemFechadaEm: stage.viagemFechadaEm,
        quantidadeIbcs: 1,
        entradas: [],
        stages: [stage],
      });
    }

    return { cargas: [...porCarga.values()] };
  }
}

function codClisDosStages(stages: readonly StageTrocaPendente[]): string[] {
  return [...new Set(stages.flatMap((stage) => {
    const codCli = stage.codCli?.trim() ?? "";
    return codCli.length > 0 ? [codCli] : [];
  }))];
}
