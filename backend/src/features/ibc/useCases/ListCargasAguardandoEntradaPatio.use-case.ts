import type { Role } from "@prisma/client";
import { assertCanLerEntradaPatio } from "../permissions/assertCanLerEntradaPatio";
import { IIbcEntradaPatioRepository } from "../repositories/IIbcEntradaPatioRepository";
import { IIbcExpedicaoRepository } from "../repositories/IIbcExpedicaoRepository";
import {
  CardChegaramAMaisPendente,
  ChegaramAMaisComEntrada,
  IbcNoClienteLido,
  StageTrocaPendente,
} from "../repositories/IbcConciliacaoRepository";
import {
  anexarSugestoesStageEntrada,
  SugestaoIbcCliente,
} from "../services/anexarSugestoesStageEntrada";
import { EntradaPatioFilaItem } from "../types/IbcEntradaPatio.types";
import { filaItemDaEntradaPendente } from "./ListEntradasPatioPendentes.use-case";

export type StageAguardandoEntrada = StageTrocaPendente & {
  sugestoes: SugestaoIbcCliente[];
};

export type EntradaChegaramAMaisListaItem = {
  id: string;
  ordem: number;
  criadoEm: Date;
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
  chegaramAMais: EntradaChegaramAMaisListaItem[];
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
    listChegaramAMaisSemResolucao(): Promise<CardChegaramAMaisPendente[]>;
    listChegaramAMaisComEntrada?(): Promise<ChegaramAMaisComEntrada[]>;
  };

  constructor(
    expedicoes: Pick<IIbcExpedicaoRepository, "listCargasAguardandoEntrada">,
    entradas: Pick<IIbcEntradaPatioRepository, "listPendentes">,
    stages: {
      listStagesSemCadastro(): Promise<StageTrocaPendente[]>;
      listIbcsNoCliente(codClis: readonly string[]): Promise<IbcNoClienteLido[]>;
      listChegaramAMaisSemResolucao(): Promise<CardChegaramAMaisPendente[]>;
      listChegaramAMaisComEntrada?(): Promise<ChegaramAMaisComEntrada[]>;
    } = {
      listStagesSemCadastro: async () => [],
      listIbcsNoCliente: async () => [],
      listChegaramAMaisSemResolucao: async () => [],
      listChegaramAMaisComEntrada: async () => [],
    },
  ) {
    this.expedicoes = expedicoes;
    this.entradas = entradas;
    this.stages = stages;
  }

  async execute(actorRole: Role): Promise<ListCargasAguardandoEntradaResult> {
    assertCanLerEntradaPatio(actorRole);
    const [cargas, fila, stagesSemSugestao, cards, resolvidos] = await Promise.all([
      this.expedicoes.listCargasAguardandoEntrada(),
      this.entradas.listPendentes().then((lidas) => lidas.map(filaItemDaEntradaPendente)),
      this.stages.listStagesSemCadastro(),
      this.stages.listChegaramAMaisSemResolucao(),
      this.stages.listChegaramAMaisComEntrada?.() ?? Promise.resolve([]),
    ]);
    const stagesTroca = stagesSemSugestao.filter((stage) => stage.origem === "TROCA");
    const codClis = codClisDosStages(stagesTroca);
    const ibcsNoCliente = codClis.length === 0 ? [] : await this.stages.listIbcsNoCliente(codClis);
    const stages = anexarSugestoesStageEntrada(stagesTroca, ibcsNoCliente);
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
        chegaramAMais: [],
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
        chegaramAMais: [],
      });
    }

    for (const card of cards) {
      const item = { id: card.id, ordem: card.ordem, criadoEm: card.criadoEm };
      const atual = porCarga.get(card.codCar);
      if (atual) {
        atual.chegaramAMais.push(item);
        atual.quantidadeIbcs += 1;
        continue;
      }
      porCarga.set(card.codCar, {
        codCar: card.codCar,
        destino: card.destino,
        situacao: card.situacao,
        previsaoSaida: card.previsaoSaida,
        viagemFechadaEm: card.viagemFechadaEm,
        quantidadeIbcs: 1,
        entradas: [],
        stages: [],
        chegaramAMais: [item],
      });
    }

    for (const card of resolvidos) {
      const entrada = porIbc.get(card.ibcId);
      if (!entrada) continue;
      const atual = porCarga.get(card.codCar);
      if (atual) {
        if (atual.entradas.some((item) => item.ibcId === entrada.ibcId)) continue;
        atual.entradas.push(entrada);
        atual.quantidadeIbcs += 1;
        continue;
      }
      porCarga.set(card.codCar, {
        codCar: card.codCar,
        destino: card.destino,
        situacao: card.situacao,
        previsaoSaida: card.previsaoSaida,
        viagemFechadaEm: card.viagemFechadaEm,
        quantidadeIbcs: 1,
        entradas: [entrada],
        stages: [],
        chegaramAMais: [],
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
