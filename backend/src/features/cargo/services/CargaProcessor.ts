import {
  MotivoLogMovimentacaoCarga,
  OrigemLogMovimentacaoCarga,
} from "@prisma/client";
import { ICargoRepository } from "../repositories/ICargoRepository";
import { ILogMovimentacaoCargaRepository } from "../repositories/LogMovimentacaoCargaRepository";
import { Carga } from "../entities/Carga";
import { Pedido } from "../entities/Pedido";
import { PesoCargaCalculator } from "./PesoCargaCalculator";
import { PedidoService } from "../../pedidos/services/PedidoService";

const SITPED_CONFIRMADO = 1;

/**
 * Orquestrador de operações complexas sobre cargas.
 * Combina PedidoService e PesoCargaCalculator para executar regras de negócio.
 */
export class CargaProcessor {
  constructor(
    private readonly cargoRepository: ICargoRepository,
    private readonly pesoCargaCalculator: PesoCargaCalculator,
    private readonly pedidoService: PedidoService,
    private readonly logMovimentacaoCargaRepository: ILogMovimentacaoCargaRepository,
  ) {}

  /**
   * Processa mudanças de peso em pedidos de uma carga.
   * Remove pedidos que não cabem mais, reposiciona os que aumentaram.
   */
  async processarMudancasPesoPedidos(carga: Carga): Promise<{
    pedidosRemovidos: number[];
    pedidosReposicionados: number[];
    pedidosSemHistorico: number[];
  }> {
    const pedidos = await this.cargoRepository.getPedidosPorCarga(carga.codCar);
    
    const pedidosRemovidos: number[] = [];
    const pedidosReposicionados: number[] = [];
    const pedidosSemHistorico: number[] = [];

    for (const pedido of pedidos) {
      try {
        const mudanca = await this.pedidoService.verificarMudancaPeso(pedido);

        // Sem histórico: cria inicial
        if (mudanca.pesoAnterior === null) {
          console.log(
            `📝 Pedido ${pedido.numPed} sem histórico. Criando registro inicial com peso: ${mudanca.pesoAtual}`,
          );
          await this.pedidoService.salvarHistoricoPeso(
            pedido,
            carga.id,
            mudanca.pesoAtual,
          );
          pedidosSemHistorico.push(Number(pedido.numPed));
          continue;
        }

        // Sem mudança: pula
        if (!mudanca.mudou) {
          console.log(`✅ Pedido ${pedido.numPed} manteve o peso: ${mudanca.pesoAtual}`);
          continue;
        }

        // Peso aumentou: verifica se ainda cabe
        if (mudanca.aumentou) {
          console.log(
            `🔺 Pedido ${pedido.numPed}: peso aumentou ${mudanca.pesoAnterior} → ${mudanca.pesoAtual}`,
          );

          const simulacao = await this.pesoCargaCalculator.simularNovoPeso(
            carga,
            pedidos,
            pedido,
          );

          let motivo: MotivoLogMovimentacaoCarga | null = null;
          let posCarAgora = 0;

          if (!simulacao.cabeNaCarga) {
            console.log(
              `🚫 Removendo pedido ${pedido.numPed} da carga ${carga.codCar}\n` +
                `   Excede em: ${simulacao.excesso}kg`,
            );
            await this.removerPedidoDaCarga(pedido);
            pedidosRemovidos.push(Number(pedido.numPed));
            motivo = MotivoLogMovimentacaoCarga.SAIU_POR_CAPACIDADE;
          } else {
            console.log(
              `✅ Pedido ${pedido.numPed} ainda cabe na carga\n` +
                `   🔄 Movendo para última posição da carga...`,
            );
            const novaPosCar = await this.moverPedidoParaFinal(carga, pedido);
            if (novaPosCar !== null) {
              pedidosReposicionados.push(Number(pedido.numPed));
              motivo = MotivoLogMovimentacaoCarga.FOI_PARA_O_FIM;
              posCarAgora = novaPosCar;
            }
          }

          await this.pedidoService.salvarHistoricoPeso(
            pedido,
            carga.id,
            mudanca.pesoAtual,
          );

          if (motivo !== null && mudanca.pesoAnterior !== null) {
            await this.registrarDecisaoWatchdog({
              carga,
              pedido,
              motivo,
              pesoConfirmado: mudanca.pesoAnterior,
              pesoObservado: mudanca.pesoAtual,
              posCarAgora,
            });
          }
        }

        // Peso reduziu: só atualiza histórico
        if (mudanca.reducao && mudanca.pesoAnterior !== null) {
          console.log(
            `🔻 Pedido ${pedido.numPed}: peso reduziu ${mudanca.pesoAnterior} → ${mudanca.pesoAtual}`,
          );
          await this.pedidoService.salvarHistoricoPeso(
            pedido,
            carga.id,
            mudanca.pesoAtual,
          );
          await this.registrarDecisaoWatchdog({
            carga,
            pedido,
            motivo: MotivoLogMovimentacaoCarga.PESO_CONFIRMADO_CAIU,
            pesoConfirmado: mudanca.pesoAnterior,
            pesoObservado: mudanca.pesoAtual,
            posCarAgora: pedido.poscar ?? 0,
          });
        }
      } catch (error) {
        console.error(`❌ Erro ao processar pedido ${pedido.numPed}:`, error);
      }
    }

    return {
      pedidosRemovidos,
      pedidosReposicionados,
      pedidosSemHistorico,
    };
  }

  private async registrarDecisaoWatchdog(input: {
    carga: Carga;
    pedido: Pedido;
    motivo: MotivoLogMovimentacaoCarga;
    pesoConfirmado: number;
    pesoObservado: number;
    posCarAgora: number;
  }): Promise<void> {
    await this.logMovimentacaoCargaRepository.append({
      codCar: input.carga.codCar,
      numPed: Number(input.pedido.numPed),
      ocorridoEm: new Date(),
      origem: OrigemLogMovimentacaoCarga.WATCHDOG,
      usuarioId: null,
      role: null,
      motivo: input.motivo,
      sitpedAntes: SITPED_CONFIRMADO,
      sitpedAgora: SITPED_CONFIRMADO,
      pesoConfirmado: input.pesoConfirmado,
      pesoObservado: input.pesoObservado,
      posCarAntes: input.pedido.poscar ?? 0,
      posCarAgora: input.posCarAgora,
      codCarDestino: null,
    });
  }

  /**
   * Remove um pedido da carga.
   */
  private async removerPedidoDaCarga(pedido: Pedido): Promise<void> {
    await this.cargoRepository.updatePedidoCarga(Number(pedido.numPed), 0, 0);
  }

  /**
   * Move um pedido para a última posição da carga.
   */
  private async moverPedidoParaFinal(
    carga: Carga,
    pedido: Pedido,
  ): Promise<number | null> {
    const pedidosList = await this.cargoRepository.getPedidosPorCarga(carga.codCar);
    const maxPosCar = Math.max(...pedidosList.map((p) => p.poscar || 0), 0);
    const posCarAtual = pedido.poscar ?? 0;

    if (posCarAtual > 0 && posCarAtual === maxPosCar) {
      return null;
    }

    const novaPosCar = maxPosCar + 1;

    await this.cargoRepository.updatePedidoCarga(
      Number(pedido.numPed),
      carga.codCar,
      novaPosCar,
    );

    console.log(`✅ Pedido reposicionado para posição: ${novaPosCar}`);
    return novaPosCar;
  }

  /**
   * Adiciona um pedido à carga se houver espaço.
   */
  async adicionarPedidoNaCarga(
    carga: Carga,
    pedido: Pedido,
  ): Promise<{ adicionado: boolean; motivo?: string }> {
    const validacao = await this.pesoCargaCalculator.validarAdicaoPedido(carga, pedido);

    if (!validacao.podeAdicionar) {
      return {
        adicionado: false,
        motivo: `Pedido excede capacidade em ${validacao.excesso}kg`,
      };
    }

    await this.moverPedidoParaFinal(carga, pedido);
    await this.pedidoService.salvarHistoricoPeso(
      pedido,
      carga.id,
      validacao.pesoPedido,
    );

    return { adicionado: true };
  }
}