import { Prisma, PrismaClient, Role } from "@prisma/client";
import prismaInstance from "../../../config/prisma";

export type FotoPedidoAlerta = {
  numPed: string;
  codCli: string | null;
  cliente: string;
  quantidadeEsperadaTotal: number;
  quantidadeEsperadaVenda: number;
  quantidadeEsperadaEmprestimo: number;
  ibcInvalido: boolean;
};

export type CargaFechadaParaAlerta = {
  codCar: number;
  fechadaEm: Date | null;
  pedidosFechados: unknown;
  fotos: FotoPedidoAlerta[];
};

export type AberturaNoFechamento = {
  codCli: string;
  numPed: string;
  pedidosFechados: unknown;
  emprestimoIniciadoEm: Date | null;
  encerradaEm: Date | null;
  motivoBaixa: string | null;
  baixadoEm: Date | null;
  convertedToContainerId: string | null;
};

export type UsuarioCandidatoAlerta = {
  id: string;
  role: Role;
  codRep: number;
};

export type NovoAlertaPedidoAbertura = {
  cargaId: string;
  codCar: number;
  codCli: string;
  cliente: string;
  texto: string;
  fechadaEm: Date;
  userIds: readonly string[];
};

export type AlertaPedidoAberturaRecord = {
  id: string;
  codCar: number;
  codCli: string;
  cliente: string;
  texto: string;
  fechadaEm: Date;
};

export type TransacaoAlertaPedidoAbertura = {
  carregarCarga(cargaId: string): Promise<CargaFechadaParaAlerta | null>;
  listarAberturasNoFechamento(
    codClis: readonly string[],
    fechadaEm: Date,
  ): Promise<AberturaNoFechamento[]>;
  listarUsuarios(filtro: Prisma.UserWhereInput): Promise<UsuarioCandidatoAlerta[]>;
  inserirAlertas(alertas: readonly NovoAlertaPedidoAbertura[]): Promise<number>;
  marcarProcessado(consumerName: string, eventId: string): Promise<void>;
};

type Db = PrismaClient | Prisma.TransactionClient;

export class AlertaPedidoAberturaRepository {
  constructor(private readonly prisma: PrismaClient = prismaInstance) {}

  async executarEmTransacao<T>(
    trabalho: (tx: TransacaoAlertaPedidoAbertura) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction((db) =>
      trabalho({
        carregarCarga: (cargaId) => carregarCarga(db, cargaId),
        listarAberturasNoFechamento: (codClis, fechadaEm) =>
          listarAberturasNoFechamento(db, codClis, fechadaEm),
        listarUsuarios: (filtro) => listarUsuarios(db, filtro),
        inserirAlertas: (alertas) => inserirAlertas(db, alertas),
        marcarProcessado: (consumerName, eventId) =>
          db.processedEvent.create({ data: { consumerName, eventId } }).then(() => undefined),
      }),
    );
  }

  async listarDoUsuario(userId: string): Promise<AlertaPedidoAberturaRecord[]> {
    const rows = await this.prisma.alertaPedidoAbertura.findMany({
      where: { copias: { some: { userId, dispensadoEm: null } } },
    });
    return rows.map(toRecord);
  }

  async dispensar(
    alertaId: string,
    userId: string,
    dispensadoEm: Date,
  ): Promise<{ dispensadoEm: Date } | null> {
    const copia = await this.prisma.alertaPedidoAberturaCopia.findUnique({
      where: { alertaId_userId: { alertaId, userId } },
      select: { id: true, dispensadoEm: true },
    });
    if (!copia) return null;
    if (copia.dispensadoEm) return { dispensadoEm: copia.dispensadoEm };
    const atualizada = await this.prisma.alertaPedidoAberturaCopia.update({
      where: { id: copia.id },
      data: { dispensadoEm },
      select: { dispensadoEm: true },
    });
    if (!atualizada.dispensadoEm) {
      throw new Error("Dispensa do alerta não gravou o instante");
    }
    return { dispensadoEm: atualizada.dispensadoEm };
  }
}

function toRecord(row: {
  id: string;
  codCar: number;
  codCli: string;
  cliente: string;
  texto: string;
  fechadaEm: Date;
}): AlertaPedidoAberturaRecord {
  return {
    id: row.id,
    codCar: row.codCar,
    codCli: row.codCli,
    cliente: row.cliente,
    texto: row.texto,
    fechadaEm: row.fechadaEm,
  };
}

async function carregarCarga(db: Db, cargaId: string): Promise<CargaFechadaParaAlerta | null> {
  const carga = await db.cargas.findUnique({
    where: { id: cargaId },
    select: { codCar: true, closedAt: true },
  });
  if (!carga) return null;

  const fotos = await db.cargaPedidoIbc.findMany({
    where: { cargaId },
    select: {
      numPed: true,
      codCli: true,
      cliente: true,
      quantidadeEsperadaTotal: true,
      quantidadeEsperadaVenda: true,
      quantidadeEsperadaEmprestimo: true,
      ibcInvalido: true,
    },
  });
  const fechada = await db.cargasFechadas.findFirst({
    where: { cargaId },
    orderBy: { createdAt: "desc" },
    select: { pedidos: true },
  });

  return {
    codCar: carga.codCar,
    fechadaEm: carga.closedAt,
    pedidosFechados: fechada?.pedidos ?? [],
    fotos,
  };
}

async function listarAberturasNoFechamento(
  db: Db,
  codClis: readonly string[],
  fechadaEm: Date,
): Promise<AberturaNoFechamento[]> {
  if (codClis.length === 0) return [];

  const fotos = await db.cargaPedidoIbc.findMany({
    where: { codCli: { in: [...codClis] } },
    select: { cargaId: true, numPed: true, codCli: true },
  });
  const fotosComCliente = fotos.flatMap((foto) =>
    foto.codCli === null || foto.codCli.length === 0 ? [] : [{ ...foto, codCli: foto.codCli }],
  );
  if (fotosComCliente.length === 0) return [];

  const alocacoes = await db.alocacaoIbc.findMany({
    where: {
      emprestimoIniciadoEm: { lt: fechadaEm },
      AND: [
        { OR: [{ encerradaEm: null }, { encerradaEm: { gt: fechadaEm } }] },
        {
          OR: fotosComCliente.map((foto) => ({
            cargaId: foto.cargaId,
            numPed: foto.numPed,
          })),
        },
      ],
    },
    select: {
      cargaId: true,
      numPed: true,
      emprestimoIniciadoEm: true,
      encerradaEm: true,
      ibc: {
        select: {
          motivoBaixa: true,
          baixadoEm: true,
          convertedToContainerId: true,
        },
      },
    },
  });
  if (alocacoes.length === 0) return [];

  const clientePorChave = new Map<string, string>();
  for (const foto of fotosComCliente) {
    clientePorChave.set(`${foto.cargaId}\0${foto.numPed}`, foto.codCli);
  }

  const cargaIds = [...new Set(alocacoes.map((alocacao) => alocacao.cargaId))];
  const pedidosPorCarga = await pedidosFechadosMaisRecentes(db, cargaIds);
  const linhas: AberturaNoFechamento[] = [];
  for (const alocacao of alocacoes) {
    if (alocacao.numPed === null) continue;
    const codCli = clientePorChave.get(`${alocacao.cargaId}\0${alocacao.numPed}`);
    if (!codCli) continue;
    linhas.push({
      codCli,
      numPed: alocacao.numPed,
      pedidosFechados: pedidosPorCarga.get(alocacao.cargaId) ?? [],
      emprestimoIniciadoEm: alocacao.emprestimoIniciadoEm,
      encerradaEm: alocacao.encerradaEm,
      motivoBaixa: alocacao.ibc.motivoBaixa,
      baixadoEm: alocacao.ibc.baixadoEm,
      convertedToContainerId: alocacao.ibc.convertedToContainerId,
    });
  }
  return linhas;
}

async function pedidosFechadosMaisRecentes(
  db: Db,
  cargaIds: readonly string[],
): Promise<Map<string, unknown>> {
  const rows = await db.cargasFechadas.findMany({
    where: { cargaId: { in: [...cargaIds] } },
    orderBy: [{ createdAt: "desc" }],
    select: { cargaId: true, pedidos: true },
  });
  const porCarga = new Map<string, unknown>();
  for (const row of rows) {
    if (!porCarga.has(row.cargaId)) porCarga.set(row.cargaId, row.pedidos);
  }
  return porCarga;
}

async function listarUsuarios(
  db: Db,
  filtro: Prisma.UserWhereInput,
): Promise<UsuarioCandidatoAlerta[]> {
  return db.user.findMany({
    where: filtro,
    select: { id: true, role: true, codRep: true },
  });
}

async function inserirAlertas(
  db: Db,
  alertas: readonly NovoAlertaPedidoAbertura[],
): Promise<number> {
  for (const alerta of alertas) {
    await db.alertaPedidoAbertura.create({
      data: {
        cargaId: alerta.cargaId,
        codCar: alerta.codCar,
        codCli: alerta.codCli,
        cliente: alerta.cliente,
        texto: alerta.texto,
        fechadaEm: alerta.fechadaEm,
        copias: {
          create: alerta.userIds.map((userId) => ({ userId })),
        },
      },
    });
  }
  return alertas.length;
}
