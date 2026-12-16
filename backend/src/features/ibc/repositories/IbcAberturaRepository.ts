import { Prisma, PrismaClient } from "@prisma/client";
import prismaInstance from "../../../config/prisma";
import { resolverCodRepPedidoFechado } from "../services/resolverCodRepPedidoFechado";
import type { LinhaAbertura } from "../types/AberturaPainel.types";
import type { IIbcAberturaRepository } from "./IIbcAberturaRepository";

/**
 * Leitura da estadia ainda aberta. A alocação escolhida é a aberta mais
 * recente que tem o instante em que o container ficou.
 */
const linhaSelect = {
  identificador: true,
  custodia: true,
  motivoBaixa: true,
  baixadoEm: true,
  convertedToContainerId: true,
  alocacoes: {
    where: { encerradaEm: null, emprestimoIniciadoEm: { not: null } },
    orderBy: { alocadoEm: "desc" },
    take: 1,
    select: {
      numPed: true,
      emprestimoIniciadoEm: true,
      encerradaEm: true,
      carga: {
        select: {
          pedidosIbc: { select: { numPed: true, codCli: true, cliente: true } },
          CargasFechadas: {
            orderBy: { createdAt: "desc" },
            take: 1,
            select: { pedidos: true },
          },
        },
      },
    },
  },
} satisfies Prisma.IbcSelect;

type LinhaRow = Prisma.IbcGetPayload<{ select: typeof linhaSelect }>;

export class IbcAberturaRepository implements IIbcAberturaRepository {
  constructor(private readonly prisma: PrismaClient = prismaInstance) {}

  async listar(): Promise<LinhaAbertura[]> {
    const rows = await this.prisma.ibc.findMany({
      where: {
        custodia: "CLIENTE",
        baixadoEm: null,
        convertedToContainerId: null,
        OR: [{ motivoBaixa: null }, { motivoBaixa: "TROCA" }],
        alocacoes: {
          some: { encerradaEm: null, emprestimoIniciadoEm: { not: null } },
        },
      },
      select: linhaSelect,
    });

    const linhas: LinhaAbertura[] = [];
    for (const row of rows) {
      const linha = toLinha(row);
      if (linha) linhas.push(linha);
    }
    return linhas;
  }
}

function toLinha(row: LinhaRow): LinhaAbertura | null {
  const alocacao = row.alocacoes[0];
  const ficouEm = alocacao?.emprestimoIniciadoEm;
  if (!alocacao || ficouEm == null) return null;

  const numPed = alocacao.numPed;
  const pedido =
    numPed == null ? undefined : alocacao.carga.pedidosIbc.find((item) => item.numPed === numPed);
  const fechada = alocacao.carga.CargasFechadas[0];
  return {
    identificador: row.identificador,
    cliente: pedido?.cliente ?? null,
    codCli: pedido?.codCli ?? null,
    codRep: numPed == null ? null : resolverCodRepPedidoFechado(fechada?.pedidos, numPed),
    ficouEm,
    custodia: row.custodia,
    motivoBaixa: row.motivoBaixa,
    baixadoEm: row.baixadoEm,
    convertedToContainerId: row.convertedToContainerId,
    alocacaoEncerradaEm: alocacao.encerradaEm,
  };
}
