import { IIbcExpedicaoRepository } from "../repositories/IIbcExpedicaoRepository";
import { isPedidoIbcElegivel } from "../services/isPedidoIbcElegivel";
import { listClientesEmOrdemEntrega } from "../services/listClientesEmOrdemEntrega";
import { LinhaKanbanCarga, linhasKanbanCarga } from "../services/linhasKanbanCarga";

export type CargaEmViagemCliente = {
  cliente: string;
  codCli: string | null;
};

export type CargaEmViagemListItem = {
  codCar: number;
  destino: string;
  situacao: string;
  previsaoSaida: Date;
  fechadoEm: Date;
  quantidadePedidos: number;
  quantidadeIbcs: number;
  quantidadeIbcsEmViagem: number;
  clientes: CargaEmViagemCliente[];
  linhas: LinhaKanbanCarga[];
};

export type ListCargasEmViagemResult = {
  cargas: CargaEmViagemListItem[];
};

export class ListCargasEmViagemUseCase {
  private readonly repository: IIbcExpedicaoRepository;

  constructor(repository?: IIbcExpedicaoRepository) {
    this.repository = repository ?? this.createDefaultRepository();
  }

  private createDefaultRepository(): IIbcExpedicaoRepository {
    // Lazy-load para evitar side effects de conexão SQL em testes unitários.
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { IbcExpedicaoRepository } = require("../repositories/IbcExpedicaoRepository");
    return new IbcExpedicaoRepository();
  }

  async execute(): Promise<ListCargasEmViagemResult> {
    const cargas = await this.repository.listCargasEmViagem();
    return {
      cargas: cargas.map((carga) => {
        const elegiveis = carga.pedidosIbc.filter(isPedidoIbcElegivel);
        return {
          codCar: carga.codCar,
          destino: carga.destino,
          situacao: carga.situacao,
          previsaoSaida: carga.previsaoSaida,
          fechadoEm: carga.expedicao.fechadoEm,
          quantidadePedidos: elegiveis.length,
          quantidadeIbcs: carga.alocacoes.length,
          quantidadeIbcsEmViagem: carga.alocacoes.filter(
            (alocacao) => alocacao.custodia === "EM_VIAGEM",
          ).length,
          clientes: listClientesEmOrdemEntrega(carga.pedidosIbc),
          linhas: linhasKanbanCarga(carga.pedidosIbc, carga.pedidosFechados),
        };
      }),
    };
  }
}
