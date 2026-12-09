import { CargaPedidoIbc, PrismaClient } from "@prisma/client";
import prismaInstance from "../../../config/prisma";
import { IIbcExpedicaoRepository } from "./IIbcExpedicaoRepository";
import {
  AlocacaoIbcEmViagemRecord,
  AlocacaoIbcRecord,
  CargaAguardandoEntrada,
  CargaEmViagem,
  CargaExpedicaoPendente,
  CargaExpedicaoRef,
  CargaPedidoIbcSnapshot,
  CreateAlocacaoIbcData,
  ExpedicaoIbcRecord,
  FecharExpedicaoIbcData,
  IbcCustodiaValue,
  IbcCandidatoPaleta,
  IbcParaCompatibilidade,
  IbcPlacaPaleta,
  IbcRecord,
  IbcVinculadoPaleta,
} from "../types/IbcExpedicao.types";

const produtoCompatInclude = {
  produto: { select: { universal: true, grupoCodigo: true } },
} as const;

const ibcPlacaSelect = {
  identificador: true,
  prefixo: true,
  produto: { select: { universal: true, grupoCodigo: true, corHex: true } },
} as const;

function toPlacaPaleta(ibc: {
  identificador: string;
  prefixo: string | null;
  produto: { universal: boolean; grupoCodigo: string | null; corHex: string } | null;
}): IbcPlacaPaleta {
  const universal = ibc.produto?.universal === true;
  return {
    identificador: ibc.identificador,
    prefixo: ibc.prefixo,
    universal,
    grupoCodigo: universal ? null : (ibc.produto?.grupoCodigo ?? null),
    corHex: ibc.produto?.corHex.toUpperCase() ?? null,
  };
}

type AlocacaoRow = {
  id: string;
  ibcId: string;
  cargaId: string;
  numPed: string | null;
  alocadoPorId: string;
  alocadoEm: Date;
  expedicaoIbcId: string | null;
  ibc?: { identificador: string };
};

export class IbcExpedicaoRepository implements IIbcExpedicaoRepository {
  constructor(private readonly prisma: PrismaClient = prismaInstance) {}

  async getCargaByCodCar(codCar: number): Promise<CargaExpedicaoRef | null> {
    const carga = await this.prisma.cargas.findUnique({
      where: { codCar },
    });
    if (!carga) {
      return null;
    }
    return this.toCargaRef(carga);
  }

  async listCargasPendentesExpedicao(): Promise<CargaExpedicaoPendente[]> {
    const cargas = await this.prisma.cargas.findMany({
      where: {
        situacao: "FECHADA",
        pedidosIbc: { some: {} },
        expedicaoIbc: null,
      },
      include: {
        pedidosIbc: { orderBy: { numPed: "asc" } },
        alocacoesIbc: {
          include: { ibc: { select: { identificador: true } } },
          orderBy: { alocadoEm: "asc" },
        },
        CargasFechadas: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { pedidos: true },
        },
      },
      orderBy: { previsaoSaida: "asc" },
    });
    return cargas.map((carga) => ({
      ...this.toCargaRef(carga),
      pedidosIbc: carga.pedidosIbc.map((pedido) =>
        this.toPedidoIbcSnapshot(pedido),
      ),
      alocacoes: carga.alocacoesIbc.map((row) => this.toAlocacaoRecord(row)),
      pedidosFechados: carga.CargasFechadas[0]?.pedidos ?? [],
    }));
  }

  async listCargasEmViagem(): Promise<CargaEmViagem[]> {
    const cargas = await this.prisma.cargas.findMany({
      where: {
        expedicaoIbc: { is: { viagemFechadaEm: null } },
        alocacoesIbc: { some: { ibc: { custodia: "EM_VIAGEM" } } },
      },
      include: {
        expedicaoIbc: true,
        pedidosIbc: true,
        alocacoesIbc: {
          include: { ibc: { select: { identificador: true, custodia: true } } },
        },
        CargasFechadas: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { pedidos: true },
        },
      },
      orderBy: [{ previsaoSaida: "asc" }, { codCar: "asc" }],
    });

    return cargas.flatMap((carga) => {
      const expedicao = carga.expedicaoIbc;
      if (!expedicao) return [];
      return [
        {
          ...this.toCargaRef(carga),
          pedidosIbc: carga.pedidosIbc.map((pedido) =>
            this.toPedidoIbcSnapshot(pedido),
          ),
          alocacoes: carga.alocacoesIbc.map((row) =>
            this.toAlocacaoEmViagem(row),
          ),
          expedicao: {
            id: expedicao.id,
            cargaId: expedicao.cargaId,
            fechadoPorId: expedicao.fechadoPorId,
            fechadoEm: expedicao.fechadoEm,
          },
          pedidosFechados: carga.CargasFechadas[0]?.pedidos ?? [],
        },
      ];
    });
  }

  async listCargasAguardandoEntrada(): Promise<CargaAguardandoEntrada[]> {
    const entradaPendente = {
      where: { status: "PENDENTE" as const },
      select: { id: true },
    };
    const cargas = await this.prisma.cargas.findMany({
      where: {
        AND: [
          { expedicaoIbc: { is: { viagemFechadaEm: { not: null } } } },
          {
            OR: [
              {
                alocacoesIbc: {
                  some: { ibc: { entradasPatio: { some: { status: "PENDENTE" } } } },
                },
              },
              {
                expedicaoIbc: {
                  is: {
                    conciliacoes: {
                      some: {
                        ibcEntrada: { entradasPatio: { some: { status: "PENDENTE" } } },
                      },
                    },
                  },
                },
              },
              {
                expedicaoIbc: {
                  is: {
                    entradasChegaramAMais: {
                      some: { entradaPatio: { status: "PENDENTE" } },
                    },
                  },
                },
              },
            ],
          },
        ],
      },
      orderBy: [{ previsaoSaida: "asc" }, { codCar: "asc" }],
      include: {
        alocacoesIbc: {
          select: {
            ibcId: true,
            ibc: { select: { entradasPatio: entradaPendente } },
          },
        },
        expedicaoIbc: {
          select: {
            viagemFechadaEm: true,
            conciliacoes: {
              select: {
                ibcEntrada: {
                  select: {
                    id: true,
                    entradasPatio: entradaPendente,
                  },
                },
              },
            },
            entradasChegaramAMais: {
              select: {
                entradaPatio: { select: { ibcId: true, status: true } },
              },
            },
          },
        },
      },
    });

    return cargas.flatMap((carga) => {
      const viagemFechadaEm = carga.expedicaoIbc?.viagemFechadaEm;
      if (!viagemFechadaEm) return [];
      const ibcIds = new Set<string>();
      for (const alocacao of carga.alocacoesIbc) {
        if (alocacao.ibc.entradasPatio.length > 0) ibcIds.add(alocacao.ibcId);
      }
      for (const marca of carga.expedicaoIbc?.conciliacoes ?? []) {
        const ibc = marca.ibcEntrada;
        if (ibc && ibc.entradasPatio.length > 0) ibcIds.add(ibc.id);
      }
      for (const card of carga.expedicaoIbc?.entradasChegaramAMais ?? []) {
        if (card.entradaPatio?.status === "PENDENTE") ibcIds.add(card.entradaPatio.ibcId);
      }
      if (ibcIds.size === 0) return [];
      return [
        {
          ...this.toCargaRef(carga),
          viagemFechadaEm,
          ibcIdsPendentes: [...ibcIds],
        },
      ];
    });
  }

  async listPedidosIbcByCargaId(
    cargaId: string,
  ): Promise<CargaPedidoIbcSnapshot[]> {
    const rows = await this.prisma.cargaPedidoIbc.findMany({
      where: { cargaId },
      orderBy: { numPed: "asc" },
    });
    return rows.map((row) => this.toPedidoIbcSnapshot(row));
  }

  async findIbcByIdentificador(
    identificador: string,
  ): Promise<IbcRecord | null> {
    const ibc = await this.prisma.ibc.findUnique({
      where: { identificador },
      include: produtoCompatInclude,
    });
    if (!ibc) {
      return null;
    }
    return this.toIbcRecord(ibc);
  }

  async markIbcDataLimite(ibcId: string): Promise<IbcRecord> {
    const updated = await this.prisma.ibc.update({
      where: { id: ibcId },
      data: {
        aptidao: "INAPTO",
        motivoInaptidao: "DATA_LIMITE",
      },
      include: produtoCompatInclude,
    });
    return this.toIbcRecord(updated);
  }

  async findAlocacaoByIbcId(
    ibcId: string,
  ): Promise<AlocacaoIbcRecord | null> {
    const alocacao = await this.prisma.alocacaoIbc.findFirst({
      where: { ibcId, encerradaEm: null },
      include: { ibc: { select: { identificador: true } } },
    });
    if (!alocacao) {
      return null;
    }
    return this.toAlocacaoRecord(alocacao);
  }

  async findAlocacaoById(id: string): Promise<AlocacaoIbcRecord | null> {
    const alocacao = await this.prisma.alocacaoIbc.findUnique({
      where: { id },
      include: { ibc: { select: { identificador: true } } },
    });
    if (!alocacao) {
      return null;
    }
    return this.toAlocacaoRecord(alocacao);
  }

  async listAlocacoesByCargaId(
    cargaId: string,
  ): Promise<AlocacaoIbcRecord[]> {
    const alocacoes = await this.prisma.alocacaoIbc.findMany({
      where: { cargaId },
      include: { ibc: { select: { identificador: true } } },
      orderBy: { alocadoEm: "asc" },
    });
    return alocacoes.map((row) => this.toAlocacaoRecord(row));
  }

  async listVinculadosPaleta(cargaId: string): Promise<IbcVinculadoPaleta[]> {
    const alocacoes = await this.prisma.alocacaoIbc.findMany({
      where: { cargaId, encerradaEm: null },
      orderBy: { alocadoEm: "asc" },
      include: { ibc: { select: ibcPlacaSelect } },
    });
    return alocacoes.map((row) => ({
      alocacaoId: row.id,
      ...toPlacaPaleta(row.ibc),
    }));
  }

  async listCandidatosPaleta(): Promise<IbcCandidatoPaleta[]> {
    const rows = await this.prisma.ibc.findMany({
      where: {
        baixadoEm: null,
        aptidao: "APTO",
        custodia: "PATIO",
        convertedToContainerId: null,
        alocacoes: { none: { encerradaEm: null } },
      },
      select: {
        ...ibcPlacaSelect,
        aptidao: true,
        custodia: true,
        dataLimite: true,
        baixadoEm: true,
        convertedToContainerId: true,
      },
      orderBy: { identificador: "asc" },
    });
    return rows.map((row) => ({
      ...toPlacaPaleta(row),
      aptidao: row.aptidao,
      custodia: row.custodia,
      dataLimite: row.dataLimite,
      baixadoEm: row.baixadoEm,
      convertedToContainerId: row.convertedToContainerId,
    }));
  }

  async listCompatibilidadePorIds(ids: readonly string[]): Promise<IbcParaCompatibilidade[]> {
    if (ids.length === 0) return [];
    const rows = await this.prisma.ibc.findMany({
      where: { id: { in: [...ids] } },
      select: {
        id: true,
        identificador: true,
        produto: { select: { universal: true, grupoCodigo: true } },
      },
    });
    return rows.map((row) => ({
      id: row.id,
      identificador: row.identificador,
      universal: row.produto?.universal === true,
      grupoCodigo: row.produto?.universal ? null : (row.produto?.grupoCodigo ?? null),
    }));
  }

  async listPlacaPaletaPorIbcIds(ids: readonly string[]): Promise<Map<string, IbcPlacaPaleta>> {
    if (ids.length === 0) return new Map();
    const rows = await this.prisma.ibc.findMany({
      where: { id: { in: [...ids] } },
      select: { id: true, ...ibcPlacaSelect },
    });
    return new Map(rows.map((row) => [row.id, toPlacaPaleta(row)]));
  }

  async findExpedicaoByCargaId(
    cargaId: string,
  ): Promise<ExpedicaoIbcRecord | null> {
    const expedicao = await this.prisma.expedicaoIbc.findUnique({
      where: { cargaId },
    });
    if (!expedicao) {
      return null;
    }
    return {
      id: expedicao.id,
      cargaId: expedicao.cargaId,
      fechadoPorId: expedicao.fechadoPorId,
      fechadoEm: expedicao.fechadoEm,
    };
  }

  async findPlacaByCargaId(cargaId: string): Promise<string | null> {
    const despacho = await this.prisma.cargaDespacho.findUnique({
      where: { cargaId },
      select: { caminhao: { select: { plate: true } } },
    });
    const placa = despacho?.caminhao.plate.trim() ?? "";
    return placa.length > 0 ? placa : null;
  }

  async createAlocacao(
    data: CreateAlocacaoIbcData,
  ): Promise<AlocacaoIbcRecord> {
    const alocacao = await this.prisma.alocacaoIbc.create({
      data: {
        ibcId: data.ibcId,
        cargaId: data.cargaId,
        numPed: data.numPed,
        alocadoPorId: data.alocadoPorId,
      },
      include: { ibc: { select: { identificador: true } } },
    });
    return this.toAlocacaoRecord(alocacao);
  }

  async deleteAlocacao(id: string): Promise<void> {
    await this.prisma.alocacaoIbc.delete({ where: { id } });
  }

  async fecharExpedicao(
    data: FecharExpedicaoIbcData,
  ): Promise<ExpedicaoIbcRecord> {
    return this.prisma.$transaction(async (tx) => {
      const expedicao = await tx.expedicaoIbc.create({
        data: {
          cargaId: data.cargaId,
          fechadoPorId: data.fechadoPorId,
        },
      });

      if (data.alocacaoIds.length > 0) {
        await tx.alocacaoIbc.updateMany({
          where: { id: { in: data.alocacaoIds } },
          data: { expedicaoIbcId: expedicao.id },
        });
      }

      if (data.ibcIds.length > 0) {
        await tx.ibc.updateMany({
          where: { id: { in: data.ibcIds } },
          data: { custodia: "EM_VIAGEM" },
        });
      }

      return {
        id: expedicao.id,
        cargaId: expedicao.cargaId,
        fechadoPorId: expedicao.fechadoPorId,
        fechadoEm: expedicao.fechadoEm,
      };
    });
  }

  private toCargaRef(carga: {
    id: string;
    codCar: number;
    destino: string;
    situacao: string;
    previsaoSaida: Date;
  }): CargaExpedicaoRef {
    return {
      id: carga.id,
      codCar: carga.codCar,
      destino: carga.destino,
      situacao: carga.situacao,
      previsaoSaida: carga.previsaoSaida,
    };
  }

  private toIbcRecord(ibc: {
    id: string;
    identificador: string;
    aptidao: IbcRecord["aptidao"];
    custodia: IbcRecord["custodia"];
    dataLimite: Date | null;
    createdAt: Date;
    convertedToContainerId: string | null;
    produto: { universal: boolean; grupoCodigo: string | null } | null;
  }): IbcRecord {
    return {
      id: ibc.id,
      identificador: ibc.identificador,
      aptidao: ibc.aptidao,
      custodia: ibc.custodia,
      dataLimite: ibc.dataLimite,
      createdAt: ibc.createdAt,
      convertedToContainerId: ibc.convertedToContainerId,
      universal: ibc.produto?.universal === true,
      grupoCodigo: ibc.produto?.universal ? null : (ibc.produto?.grupoCodigo ?? null),
    };
  }

  private toPedidoIbcSnapshot(row: CargaPedidoIbc): CargaPedidoIbcSnapshot {
    return {
      numPed: row.numPed,
      codCli: row.codCli,
      cliente: row.cliente,
      quantidadeEsperadaTotal: row.quantidadeEsperadaTotal,
      quantidadeEsperadaVenda: row.quantidadeEsperadaVenda,
      quantidadeEsperadaEmprestimo: row.quantidadeEsperadaEmprestimo,
      ibcInvalido: row.ibcInvalido,
      posCar: row.posCar,
      gruposCodigo: row.gruposCodigo,
    };
  }

  private toAlocacaoEmViagem(row: AlocacaoRow & {
    ibc: { identificador: string; custodia: IbcCustodiaValue };
  }): AlocacaoIbcEmViagemRecord {
    return {
      ...this.toAlocacaoRecord(row),
      custodia: row.ibc.custodia,
    };
  }

  private toAlocacaoRecord(row: AlocacaoRow): AlocacaoIbcRecord {
    return {
      id: row.id,
      ibcId: row.ibcId,
      cargaId: row.cargaId,
      numPed: row.numPed,
      alocadoPorId: row.alocadoPorId,
      alocadoEm: row.alocadoEm,
      expedicaoIbcId: row.expedicaoIbcId,
      identificador: row.ibc?.identificador ?? "",
    };
  }
}
