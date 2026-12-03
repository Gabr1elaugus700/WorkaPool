import { IIbcExpedicaoRepository } from "../repositories/IIbcExpedicaoRepository";
import { isPedidoIbcElegivel } from "../services/isPedidoIbcElegivel";
import {
  ClienteDaCarga,
  listClientesEmOrdemEntrega,
} from "../services/listClientesEmOrdemEntrega";
import { LinhaKanbanCarga, linhasKanbanCarga } from "../services/linhasKanbanCarga";
import {
  CargaExpedicaoListItem,
  summarizeCargaExpedicao,
} from "../services/summarizeCargaExpedicao";

export type CargaExpedicaoListaItem = CargaExpedicaoListItem & {
  quantidadePedidos: number;
  clientes: ClienteDaCarga[];
  linhas: LinhaKanbanCarga[];
};

export type ListCargasExpedicaoResult = {
  cargas: CargaExpedicaoListaItem[];
};

export class ListCargasExpedicaoUseCase {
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

  async execute(): Promise<ListCargasExpedicaoResult> {
    const cargas = await this.repository.listCargasPendentesExpedicao();

    return {
      cargas: cargas.map(({ pedidosIbc, alocacoes, pedidosFechados, ...carga }) => ({
        ...summarizeCargaExpedicao({
          carga,
          pedidos: pedidosIbc,
          alocacoes,
          expedicao: null,
        }),
        quantidadePedidos: pedidosIbc.filter(isPedidoIbcElegivel).length,
        clientes: listClientesEmOrdemEntrega(pedidosIbc),
        linhas: linhasKanbanCarga(pedidosIbc, pedidosFechados),
      })),
    };
  }
}
