import { PrismaClient } from '@prisma/client';
import { sqlPool, sqlPoolConnect } from '../../../database/sqlServer';
import { PedidoRaw } from '../types/PedidoRaw';
import { PedidoCargo } from '../types/PedidoCargo.types';
import { mapRawToPedidos } from '../mappers/PedidoMapper';
import { HistoricoPesoPedido } from '../entities/HistoricoPesoPedido';
import {
  IPedidosRepository,
  PedidoStageSnapshot,
  VinculoPedidoCarga,
} from './IPedidosRepository';
import { AppError } from '../../../utils/AppError';
import {
  QUERY_GET_PEDIDOS_BY_REP,
  QUERY_GET_PEDIDO_WEIGHT,
  QUERY_GET_PEDIDOS_BY_CARGA,
  QUERY_GET_PEDIDOS_STAGE_BY_CARGA,
  QUERY_GET_VINCULO_PEDIDO,
} from '../queries/pedidosQueries';

/**
 * Implementação do repositório de pedidos.
 * Acessa o ERP Sapiens (SQL Server) e banco local (Prisma).
 */
export class PedidosRepository implements IPedidosRepository {
  constructor(private prisma: PrismaClient = new PrismaClient()) {}

  async getPedidos(codRep?: number, codCar?: number): Promise<PedidoCargo[]> {
    await sqlPoolConnect;

    const isAll = !codRep || codRep === 999;
    const request = sqlPool.request();

    if (!isAll) {
      request.input('codRep', codRep);
    }

    const query = QUERY_GET_PEDIDOS_BY_REP(isAll);
    const result = await request.query<PedidoRaw>(query);

    return mapRawToPedidos(result.recordset);
  }

  async getPedidosByCarga(codCar: number): Promise<PedidoCargo[]> {
    await sqlPoolConnect;

    const result = await sqlPool
      .request()
      .input('codCar', codCar)
      .query<PedidoRaw>(QUERY_GET_PEDIDOS_BY_CARGA);

    return mapRawToPedidos(result.recordset);
  }

  async getPedidosStageByCarga(codCar: number): Promise<PedidoStageSnapshot[]> {
    await sqlPoolConnect;
    const result = await sqlPool
      .request()
      .input('codCar', codCar)
      .query<{ NUM_PED: number; PESO: number; CODCAR: number; POSCAR: number; SITPED: number }>(
        QUERY_GET_PEDIDOS_STAGE_BY_CARGA,
      );
    return result.recordset.map((row) => ({
      numPed: Number(row.NUM_PED),
      peso: Number(row.PESO),
      codCar: Number(row.CODCAR),
      posCar: Number(row.POSCAR),
      sitPed: Number(row.SITPED),
    }));
  }

  async getPedidoWeight(
    numPed: number,
  ): Promise<{ numPed: number; peso: number }> {
    await sqlPoolConnect;

    const result = await sqlPool
      .request()
      .input('numPed', numPed)
      .query<PedidoRaw>(QUERY_GET_PEDIDO_WEIGHT);

    if (result.recordset.length === 0) {
      throw new AppError({
        message: `Pedido ${numPed} não encontrado.`,
        statusCode: 404,
        code: 'PEDIDOS_NOT_FOUND',
        details: { numPed, source: 'getPedidoWeight' },
      });
    }

    const pedidos = mapRawToPedidos(result.recordset);
    const pedido = pedidos[0];

    return {
      numPed: Number(pedido.numPed),
      peso: Number(pedido.peso),
    };
  }

  async getPedidoSituacaoSapiens(
    numPed: number,
  ): Promise<{ numPed: number; sitPed: number }> {
    const vinculo = await this.getVinculoPedido(numPed);
    return { numPed: vinculo.numPed, sitPed: vinculo.sitPed };
  }

  async getVinculoPedido(numPed: number): Promise<VinculoPedidoCarga> {
    await sqlPoolConnect;

    const result = await sqlPool
      .request()
      .input('numPed', numPed)
      .query(QUERY_GET_VINCULO_PEDIDO);

    if (result.recordset.length === 0) {
      throw new AppError({
        message: `Pedido ${numPed} não encontrado.`,
        statusCode: 404,
        code: 'PEDIDOS_NOT_FOUND',
        details: { numPed, source: 'getVinculoPedido' },
      });
    }

    const row = result.recordset[0];
    return {
      numPed: Number(row.NUM_PED),
      codCar: Number(row.CODCAR),
      posCar: Number(row.POSCAR),
      sitPed: Number(row.SIT_PED),
    };
  }

  async createHistoricoPeso(
    numPed: number,
    cargaId: string,
    peso: number,
  ): Promise<void> {
    console.log('💾 [PedidosRepository] Criando histórico de peso:', {
      numPed,
      cargaId,
      peso,
    });

    // Validar peso
    if (isNaN(peso) || peso === null || peso === undefined) {
      console.error('❌ [PedidosRepository] Peso inválido:', peso);
      throw new AppError({
        message: `Peso inválido para o pedido ${numPed}: ${peso}`,
        statusCode: 422,
        code: 'PEDIDOS_INVALID_WEIGHT',
        details: { numPed, peso },
      });
    }

    await this.prisma.historicoPesoPedidos.create({
      data: {
        numPed,
        peso,
        carga: {
          connect: { id: cargaId },
        },
      },
    });

    console.log('✅ [PedidosRepository] Histórico de peso criado com sucesso');
  }

  async getLastHistoricoPeso(
    numPed: number,
  ): Promise<HistoricoPesoPedido | null> {
    const result = await this.prisma.historicoPesoPedidos.findFirst({
      where: { numPed },
      orderBy: { createdAt: 'desc' },
      include: { carga: true },
    });

    if (!result) {
      return null;
    }

    return new HistoricoPesoPedido(
      result.numPed,
      Number(result.peso),
      result.carga.codCar,
      result.createdAt,
    );
  }
}
