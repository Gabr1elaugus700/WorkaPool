import type { Role } from "@prisma/client";
import { assertCanOperarEntradaPatio } from "../permissions/assertCanOperarEntradaPatio";
import { IIbcEntradaPatioRepository } from "../repositories/IIbcEntradaPatioRepository";
import { IIbcExpedicaoRepository } from "../repositories/IIbcExpedicaoRepository";
import { EntradaPatioFilaItem } from "../types/IbcEntradaPatio.types";

export type CargaAguardandoEntradaListaItem = {
  codCar: number;
  destino: string;
  situacao: string;
  previsaoSaida: Date;
  viagemFechadaEm: Date;
  quantidadeIbcs: number;
  entradas: EntradaPatioFilaItem[];
};

export type ListCargasAguardandoEntradaResult = {
  cargas: CargaAguardandoEntradaListaItem[];
};

export class ListCargasAguardandoEntradaPatioUseCase {
  private readonly expedicoes: Pick<IIbcExpedicaoRepository, "listCargasAguardandoEntrada">;
  private readonly entradas: Pick<IIbcEntradaPatioRepository, "listPendentes">;

  constructor(
    expedicoes: Pick<IIbcExpedicaoRepository, "listCargasAguardandoEntrada">,
    entradas: Pick<IIbcEntradaPatioRepository, "listPendentes">,
  ) {
    this.expedicoes = expedicoes;
    this.entradas = entradas;
  }

  async execute(actorRole: Role): Promise<ListCargasAguardandoEntradaResult> {
    assertCanOperarEntradaPatio(actorRole);
    const [cargas, fila] = await Promise.all([
      this.expedicoes.listCargasAguardandoEntrada(),
      this.entradas.listPendentes(),
    ]);
    const porIbc = new Map(fila.map((item) => [item.ibcId, item]));

    return {
      cargas: cargas.flatMap((carga) => {
        const entradas = carga.ibcIdsPendentes.flatMap((ibcId) => {
          const item = porIbc.get(ibcId);
          return item ? [item] : [];
        });
        if (entradas.length === 0) return [];
        return [
          {
            codCar: carga.codCar,
            destino: carga.destino,
            situacao: carga.situacao,
            previsaoSaida: carga.previsaoSaida,
            viagemFechadaEm: carga.viagemFechadaEm,
            quantidadeIbcs: entradas.length,
            entradas,
          },
        ];
      }),
    };
  }
}
