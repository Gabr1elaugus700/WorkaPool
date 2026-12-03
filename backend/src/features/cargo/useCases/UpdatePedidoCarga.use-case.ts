import {
  MotivoLogMovimentacaoCarga,
  OrigemLogMovimentacaoCarga,
  Role,
} from "@prisma/client";
import { ICargoRepository } from "../repositories/ICargoRepository";
import { CargoRepository } from "../repositories/CargoRepository";
import {
  ILogMovimentacaoCargaRepository,
  LogMovimentacaoCargaRepository,
} from "../repositories/LogMovimentacaoCargaRepository";
import {
  IPedidosRepository,
  VinculoPedidoCarga,
} from "../../pedidos/repositories/IPedidosRepository";
import { PedidosRepository } from "../../pedidos/repositories/PedidosRepository";
import { AppError } from "../../../utils/AppError";
import { cargoCapacityWeight } from "../services/cargoCapacityWeight";

export type AtorAlocacaoPedido = {
  usuarioId: string;
  role: Role;
};

const PRIVILEGED_ROLES: ReadonlySet<Role> = new Set([
  Role.ADMIN,
  Role.LOGISTICA,
  Role.GERENTE_DPTO,
]);

export class UpdatePedidoCargaUseCase {
  constructor(
    private readonly cargoRepository: ICargoRepository = new CargoRepository(
      new PedidosRepository(),
    ),
    private readonly pedidosRepository: IPedidosRepository = new PedidosRepository(),
    private readonly logMovimentacaoCargaRepository: ILogMovimentacaoCargaRepository = new LogMovimentacaoCargaRepository(),
  ) {}

  async execute(
    numPed: number,
    codCar: number,
    posCar: number,
    ator: AtorAlocacaoPedido,
  ): Promise<void> {
    if (numPed == null || codCar == null || posCar == null) {
      throw new AppError({
        message: "Dados obrigatórios ausentes para atualizar pedido na carga",
        statusCode: 400,
        code: "CARGO_PEDIDO_DATA_REQUIRED",
        details: { numPed, codCar, posCar },
      });
    }

    const vinculo = await this.pedidosRepository.getVinculoPedido(numPed);

    if (codCar > 0) {
      this.assertPedidoConfirmado(numPed, vinculo.sitPed);
      await this.assertCapacityAllowsAllocation(numPed, codCar, ator.role);
    }

    await this.cargoRepository.updatePedidoCarga(numPed, codCar, posCar);
    const pesoDaRegua = await this.gravarHistoricoAoEntrar(numPed, codCar);
    await this.registrarMovimentoManual(
      numPed,
      codCar,
      posCar,
      ator,
      vinculo,
      pesoDaRegua,
    );
  }

  private async gravarHistoricoAoEntrar(
    numPed: number,
    codCar: number,
  ): Promise<number | null | undefined> {
    if (codCar <= 0) {
      return undefined;
    }

    try {
      const { peso } = await this.pedidosRepository.getPedidoWeight(numPed);
      console.log("⚖️ [UseCase] Peso do pedido obtido:", peso);

      const carga = await this.cargoRepository.getCargaByCodCar(codCar);
      if (!carga) {
        console.error("❌ [UseCase] Carga não encontrada:", codCar);
        throw new AppError({
          message: `Carga ${codCar} não encontrada`,
          statusCode: 404,
          code: "CARGO_NOT_FOUND",
          details: { codCar },
        });
      }

      await this.pedidosRepository.createHistoricoPeso(numPed, carga.id, peso);
      return peso;
    } catch (error) {
      console.error("❌ [UseCase] Erro ao salvar histórico de peso:", error);
      return null;
    }
  }

  private assertPedidoConfirmado(numPed: number, sitPed: number): void {
    if (sitPed !== 1) {
      throw new AppError({
        message: `Pedido ${numPed} não está confirmado para alocação em carga`,
        statusCode: 409,
        code: "CARGO_PEDIDO_NAO_CONFIRMADO",
        details: { numPed, sitPed },
      });
    }
  }

  private async pesoConfirmadoDoPedido(
    numPed: number,
    sitPed: number,
  ): Promise<number | null> {
    if (sitPed !== 1) {
      return null;
    }

    try {
      const { peso } = await this.pedidosRepository.getPedidoWeight(numPed);
      return peso;
    } catch (error) {
      console.error("❌ [UseCase] Erro ao ler peso confirmado para o log:", error);
      return null;
    }
  }

  private async registrarMovimentoManual(
    numPed: number,
    codCar: number,
    posCar: number,
    ator: AtorAlocacaoPedido,
    vinculo: VinculoPedidoCarga,
    pesoDaRegua: number | null | undefined,
  ): Promise<void> {
    const decisao = this.decidirMovimentoManual(codCar, posCar, vinculo);
    if (!decisao) {
      return;
    }

    const pesoConfirmado =
      pesoDaRegua === undefined
        ? await this.pesoConfirmadoDoPedido(numPed, vinculo.sitPed)
        : pesoDaRegua;
    await this.appendMovimentoUsuario({
      ...decisao,
      numPed,
      ator,
      sitPed: vinculo.sitPed,
      pesoConfirmado,
    });
  }

  private decidirMovimentoManual(
    codCar: number,
    posCar: number,
    vinculo: VinculoPedidoCarga,
  ): {
    codCar: number;
    motivo: MotivoLogMovimentacaoCarga;
    posCarAntes: number;
    posCarAgora: number;
    codCarDestino: number | null;
  } | null {
    if (codCar <= 0) {
      if (vinculo.codCar <= 0) {
        return null;
      }

      return {
        codCar: vinculo.codCar,
        motivo: MotivoLogMovimentacaoCarga.TIROU,
        posCarAntes: vinculo.posCar,
        posCarAgora: posCar,
        codCarDestino: null,
      };
    }

    if (vinculo.codCar > 0) {
      if (vinculo.codCar === codCar) {
        return null;
      }

      return {
        codCar: vinculo.codCar,
        motivo: MotivoLogMovimentacaoCarga.MUDOU_DE_CARGA,
        posCarAntes: vinculo.posCar,
        posCarAgora: posCar,
        codCarDestino: codCar,
      };
    }

    return {
      codCar,
      motivo: MotivoLogMovimentacaoCarga.ALOCOU,
      posCarAntes: vinculo.posCar,
      posCarAgora: posCar,
      codCarDestino: null,
    };
  }

  private async appendMovimentoUsuario(input: {
    codCar: number;
    numPed: number;
    ator: AtorAlocacaoPedido;
    motivo: MotivoLogMovimentacaoCarga;
    sitPed: number;
    pesoConfirmado: number | null;
    posCarAntes: number;
    posCarAgora: number;
    codCarDestino: number | null;
  }): Promise<void> {
    await this.logMovimentacaoCargaRepository.append({
      codCar: input.codCar,
      numPed: input.numPed,
      ocorridoEm: new Date(),
      origem: OrigemLogMovimentacaoCarga.USUARIO,
      usuarioId: input.ator.usuarioId,
      role: input.ator.role,
      motivo: input.motivo,
      sitpedAntes: input.sitPed,
      sitpedAgora: input.sitPed,
      pesoConfirmado: input.pesoConfirmado,
      pesoObservado: null,
      posCarAntes: input.posCarAntes,
      posCarAgora: input.posCarAgora,
      codCarDestino: input.codCarDestino,
    });
  }

  private async assertCapacityAllowsAllocation(
    numPed: number,
    codCar: number,
    role: Role,
  ): Promise<void> {
    if (PRIVILEGED_ROLES.has(role)) {
      return;
    }

    const carga = await this.cargoRepository.getCargaByCodCar(codCar);
    if (!carga) {
      throw new AppError({
        message: `Carga ${codCar} não encontrada`,
        statusCode: 404,
        code: "CARGO_NOT_FOUND",
        details: { codCar },
      });
    }

    const pedidosNaCarga = await this.cargoRepository.getPedidosPorCarga(codCar);
    const pedidosSemAlvo = pedidosNaCarga.filter(
      (pedido) => Number(pedido.numPed) !== numPed,
    );
    const pesoOcupado =
      cargoCapacityWeight.occupiedFromPedidos(pedidosSemAlvo);
    const { peso: pesoPedido } =
      await this.pedidosRepository.getPedidoWeight(numPed);
    const pesoTotal = pesoOcupado + pesoPedido;

    if (pesoTotal > carga.pesoMaximo) {
      throw new AppError({
        message: `Capacidade da carga ${codCar} excedida`,
        statusCode: 422,
        code: "CARGO_CAPACIDADE_EXCEDIDA",
        details: {
          codCar,
          pesoPedido,
          pesoOcupado,
          pesoMaximo: carga.pesoMaximo,
          excesso: pesoTotal - carga.pesoMaximo,
        },
      });
    }
  }
}
