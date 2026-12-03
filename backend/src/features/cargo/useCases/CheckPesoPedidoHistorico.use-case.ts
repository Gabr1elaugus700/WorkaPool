import { ICargoRepository } from "../repositories/ICargoRepository";
import { CargoRepository } from "../repositories/CargoRepository";
import { GetCargasBySituacaoUseCase } from "./GetCargaBySituacao.use-case";
import { SituacaoCarga } from "../entities/Carga";
import { CargaProcessor } from "../services/CargaProcessor";
import { PesoCargaCalculator } from "../services/PesoCargaCalculator";
import { PedidoService } from "../../pedidos/services/PedidoService";
import { PedidosRepository } from "../../pedidos/repositories/PedidosRepository";
import { PedidoStageWatchdogService } from "../services/PedidoStageWatchdogService";
import { LogMovimentacaoCargaRepository } from "../repositories/LogMovimentacaoCargaRepository";

interface CheckPesoPedidoHistoricoDependencies {
  cargoRepository?: ICargoRepository;
  pedidoService?: PedidoService;
  pesoCargaCalculator?: PesoCargaCalculator;
  cargaProcessor?: CargaProcessor;
  pedidoStageWatchdogService?: PedidoStageWatchdogService;
}

/**
 * Use Case: Verifica e processa mudanças de peso em pedidos de cargas abertas.
 * 
 * Fluxo:
 * 1. Busca todas as cargas abertas
 * 2. Para cada carga, verifica mudanças de peso nos pedidos
 * 3. Remove pedidos que não cabem mais
 * 4. Reposiciona pedidos com peso aumentado
 * 5. Atualiza histórico de peso
 */
export class CheckPesoPedidoHistoricoUseCase {
  private readonly cargoRepository: ICargoRepository;
  private readonly pedidoService: PedidoService;
  private readonly pesoCargaCalculator: PesoCargaCalculator;
  private readonly cargaProcessor: CargaProcessor;
  private readonly pedidoStageWatchdogService: PedidoStageWatchdogService;

  constructor(dependencies: CheckPesoPedidoHistoricoDependencies = {}) {
    let defaultPedidosRepository: PedidosRepository | undefined;
    const getDefaultPedidosRepository = (): PedidosRepository => {
      defaultPedidosRepository ??= new PedidosRepository();
      return defaultPedidosRepository;
    };

    this.cargoRepository =
      dependencies.cargoRepository ??
      new CargoRepository(getDefaultPedidosRepository());
    this.pedidoService =
      dependencies.pedidoService ??
      new PedidoService(getDefaultPedidosRepository());
    this.pesoCargaCalculator =
      dependencies.pesoCargaCalculator ??
      new PesoCargaCalculator(this.cargoRepository, this.pedidoService);
    this.cargaProcessor =
      dependencies.cargaProcessor ??
      new CargaProcessor(
        this.cargoRepository,
        this.pesoCargaCalculator,
        this.pedidoService,
        new LogMovimentacaoCargaRepository(),
      );
    this.pedidoStageWatchdogService =
      dependencies.pedidoStageWatchdogService ??
      new PedidoStageWatchdogService({
        pedidosRepository: getDefaultPedidosRepository(),
        cargoRepository: this.cargoRepository,
      });
  }

  async execute() {
    const abertas = await new GetCargasBySituacaoUseCase(
      this.cargoRepository,
    ).execute(
      SituacaoCarga.ABERTA,
    );
    const solicitadas = await new GetCargasBySituacaoUseCase(
      this.cargoRepository,
    ).execute(
      SituacaoCarga.SOLICITADA,
    );
    const cargas = [...abertas, ...solicitadas];

    for (const carga of cargas) {
      await this.pedidoStageWatchdogService.processarCarga(carga);
      await this.cargaProcessor.processarMudancasPesoPedidos(carga);
    }

    return cargas;
  }
}
