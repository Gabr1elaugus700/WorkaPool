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

    console.log(`🔍 Verificando ${cargas.length} carga(s) aberta(s)/solicitada(s)...`);

    let totalRemovidos = 0;
    let totalReposicionados = 0;
    let totalSemHistorico = 0;

    for (const carga of cargas) {
      console.log(`\n📦 Processando carga ${carga.codCar}...`);

      await this.pedidoStageWatchdogService.processarCarga(carga);
      const resultado = await this.cargaProcessor.processarMudancasPesoPedidos(carga);

      totalRemovidos += resultado.pedidosRemovidos.length;
      totalReposicionados += resultado.pedidosReposicionados.length;
      totalSemHistorico += resultado.pedidosSemHistorico.length;

      if (resultado.pedidosRemovidos.length > 0) {
        console.log(`🚫 Pedidos removidos: ${resultado.pedidosRemovidos.join(', ')}`);
      }

      if (resultado.pedidosReposicionados.length > 0) {
        console.log(`🔄 Pedidos reposicionados: ${resultado.pedidosReposicionados.join(', ')}`);
      }

      if (resultado.pedidosSemHistorico.length > 0) {
        console.log(`📝 Históricos criados: ${resultado.pedidosSemHistorico.join(', ')}`);
      }

      const pesoDisponivel = await this.pesoCargaCalculator.calculaPesoDisponivel(carga);
      console.log(`✅ Carga ${carga.codCar} - Peso disponível: ${pesoDisponivel}kg`);
    }

    console.log(
      `\n✅ Verificação concluída:\n` +
      `   📦 ${cargas.length} carga(s) processada(s)\n` +
      `   🚫 ${totalRemovidos} pedido(s) removido(s)\n` +
      `   🔄 ${totalReposicionados} pedido(s) reposicionado(s)\n` +
      `   📝 ${totalSemHistorico} histórico(s) criado(s)`
    );

    return cargas;
  }
}
