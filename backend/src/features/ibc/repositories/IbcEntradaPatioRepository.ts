import { Prisma, PrismaClient } from "@prisma/client";
import prismaInstance from "../../../config/prisma";
import { AppError } from "../../../utils/AppError";
import { decidirChecklistEntrada, ehChecklistDeEntrada } from "../services/escolherChecklistEntrada";
import {
  ChecklistDaEntrada,
  ChecklistEntradaGravado,
  ContextoChecklistEntrada,
  DefinicaoChecklistEntrada,
  DecidirAberturaEntrada,
  DecidirConclusaoEntrada,
  EntradaParaConcluir,
  EntradaPatioAberta,
  EntradaPatioConcluida,
  EntradaPatioFilaItem,
  IbcParaAbrirEntrada,
  InspecaoDaEntrada,
  ModeloChecklistEntrada,
} from "../types/IbcEntradaPatio.types";
import { ibcChecklistMomento, type IbcChecklistMomento } from "../utils/ibcChecklistMomento";
import { IIbcEntradaPatioRepository } from "./IIbcEntradaPatioRepository";

const checklistAtivoDeEntrada = {
  ativo: true,
  momentos: { has: ibcChecklistMomento.entradaPatio },
} satisfies Prisma.ChecklistModeloWhereInput;

const modeloChecklistSelect = {
  id: true,
  nome: true,
  ativo: true,
  tipo: true,
  momentos: true,
} satisfies Prisma.ChecklistModeloSelect;

type ModeloRow = Prisma.ChecklistModeloGetPayload<{ select: typeof modeloChecklistSelect }>;

type Db = Prisma.TransactionClient | PrismaClient;

const vinculoChecklistSelect = {
  checklistModeloId: true,
  vinculadoEm: true,
  vinculadoPorId: true,
  checklistModelo: { select: modeloChecklistSelect },
} satisfies Prisma.IbcChecklistVinculoSelect;

const padroesChecklistSelect = {
  checklistPadroes: {
    where: { situacao: "ENTRADA_PATIO" },
    select: { checklistModelo: { select: modeloChecklistSelect } },
  },
} satisfies Prisma.IbcProdutoSelect;

const ibcChecklistEntradaSelect = {
  baixadoEm: true,
  produtoId: true,
  aptidao: true,
  motivoInaptidao: true,
  primeiraInspecaoEm: true,
  checklistVinculos: { select: vinculoChecklistSelect },
  produto: { select: padroesChecklistSelect },
  entradasPatio: {
    where: { status: "PENDENTE" },
    orderBy: { abertoEm: "asc" },
    take: 1,
    select: {
      id: true,
      abertoEm: true,
      inspecoes: { select: { checklistModeloId: true } },
    },
  },
} satisfies Prisma.IbcSelect;

const entradaPendenteSelect = {
  id: true,
  ibcId: true,
  origem: true,
  abertoEm: true,
  inspecoes: { select: { checklistModeloId: true } },
  ibc: {
    select: {
      identificador: true,
      baixadoEm: true,
      produtoId: true,
      aptidao: true,
      motivoInaptidao: true,
      primeiraInspecaoEm: true,
      checklistVinculos: { select: vinculoChecklistSelect },
      produto: { select: padroesChecklistSelect },
    },
  },
} satisfies Prisma.EntradaPatioIbcSelect;

type EntradaPendenteRow = Prisma.EntradaPatioIbcGetPayload<{ select: typeof entradaPendenteSelect }>;

const ibcSelect = {
  id: true,
  identificador: true,
  baixadoEm: true,
  custodia: true,
  aptidao: true,
  motivoInaptidao: true,
  dataLimite: true,
  tipoCadastro: true,
  aquisicao: true,
} satisfies Prisma.IbcSelect;

type IbcRow = Prisma.IbcGetPayload<{ select: typeof ibcSelect }>;

export class IbcEntradaPatioRepository implements IIbcEntradaPatioRepository {
  private readonly prisma: PrismaClient;

  constructor(prismaClient: PrismaClient = prismaInstance) {
    this.prisma = prismaClient;
  }

  async abrir(
    ibcId: string,
    decidir: DecidirAberturaEntrada,
    db?: Prisma.TransactionClient,
  ): Promise<EntradaPatioAberta> {
    const run = (tx: Prisma.TransactionClient) => this.abrirNaTransacao(tx, ibcId, decidir);
    return db ? run(db) : this.prisma.$transaction(run);
  }

  async listPendentes(): Promise<EntradaPatioFilaItem[]> {
    const [rows, catalogo] = await Promise.all([
      this.prisma.entradaPatioIbc.findMany({
        where: { status: "PENDENTE" },
        orderBy: { abertoEm: "asc" },
        select: entradaPendenteSelect,
      }),
      this.prisma.checklistModelo.findMany({
        where: { tipo: "IBC" },
        select: modeloChecklistSelect,
      }),
    ]);
    const modelos = catalogo.map(paraModelo);
    return rows.map((row) => paraFilaItem(row, modelos));
  }

  async lerContextoChecklistEntrada(ibcId: string): Promise<ContextoChecklistEntrada | null> {
    return this.lerContexto(this.prisma, ibcId, null);
  }

  async definirChecklistEntrada(
    ibcId: string,
    checklistModeloId: string,
    decidir: (contexto: ContextoChecklistEntrada | null) => DefinicaoChecklistEntrada,
  ): Promise<ChecklistEntradaGravado> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Ibc" WHERE "id" = ${ibcId} FOR UPDATE`;
      const contexto = await this.lerContexto(tx, ibcId, checklistModeloId);
      const definicao = decidir(contexto);
      if (definicao.acao === "manter") return definicao.gravado;
      const gravado = definicao.gravado;
      if (definicao.acao === "substituir") {
        await tx.ibcChecklistVinculo.deleteMany({
          where: { ibcId, checklistModeloId: definicao.removerChecklistModeloId },
        });
      }
      try {
        await tx.ibcChecklistVinculo.create({
          data: {
            ibcId: gravado.ibcId,
            checklistModeloId: gravado.checklistModeloId,
            situacao: gravado.situacao,
            vinculadoPorId: gravado.vinculadoPorId,
            vinculadoEm: gravado.vinculadoEm,
          },
        });
      } catch (err: unknown) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
          throw new AppError({
            message: "Checklist já vinculado a este IBC",
            statusCode: 409,
            code: "IBC_CHECKLIST_JA_VINCULADO",
            details: { checklistModeloId: gravado.checklistModeloId },
          });
        }
        throw err;
      }
      return gravado;
    });
  }

  private async lerContexto(
    db: Db,
    ibcId: string,
    checklistModeloId: string | null,
  ): Promise<ContextoChecklistEntrada | null> {
    const [ibc, catalogo, pedido] = await Promise.all([
      db.ibc.findUnique({ where: { id: ibcId }, select: ibcChecklistEntradaSelect }),
      db.checklistModelo.findMany({ where: { tipo: "IBC" }, select: modeloChecklistSelect }),
      checklistModeloId
        ? db.checklistModelo.findUnique({ where: { id: checklistModeloId }, select: modeloChecklistSelect })
        : Promise.resolve(null),
    ]);
    if (!ibc) return null;
    const entrada = ibc.entradasPatio[0] ?? null;
    return {
      ibcId,
      baixadoEm: ibc.baixadoEm,
      produtoId: ibc.produtoId,
      aptidao: ibc.aptidao,
      motivoInaptidao: ibc.motivoInaptidao,
      primeiraInspecaoEm: ibc.primeiraInspecaoEm,
      entrada: entrada
        ? {
            id: entrada.id,
            abertoEm: entrada.abertoEm,
            inspecionados: entrada.inspecoes.map((inspecao) => inspecao.checklistModeloId),
          }
        : null,
      vinculos: ibc.checklistVinculos.map((vinculo) => ({
        ...paraModelo(vinculo.checklistModelo),
        vinculadoEm: vinculo.vinculadoEm,
        vinculadoPorId: vinculo.vinculadoPorId,
      })),
      padroes: (ibc.produto?.checklistPadroes ?? []).map((padrao) => paraModelo(padrao.checklistModelo)),
      catalogo: catalogo.map(paraModelo),
      pedido: pedido ? paraModelo(pedido) : null,
    };
  }

  async concluir(
    ibcId: string,
    decidir: DecidirConclusaoEntrada,
    db?: Prisma.TransactionClient,
  ): Promise<EntradaPatioConcluida> {
    const run = (tx: Prisma.TransactionClient) => this.concluirNaTransacao(tx, ibcId, decidir);
    return db ? run(db) : this.prisma.$transaction(run);
  }

  private async abrirNaTransacao(
    tx: Prisma.TransactionClient,
    ibcId: string,
    decidir: DecidirAberturaEntrada,
  ): Promise<EntradaPatioAberta> {
    await tx.$queryRaw`SELECT "id" FROM "Ibc" WHERE "id" = ${ibcId} FOR UPDATE`;
    const ibc = await tx.ibc.findUnique({ where: { id: ibcId }, select: ibcSelect });
    const pendente = ibc
      ? await tx.entradaPatioIbc.findFirst({ where: { ibcId, status: "PENDENTE" }, select: { id: true } })
      : null;
    const data = decidir(ibc ? toParaAbrir(ibc) : null, pendente != null);
    try {
      const entrada = await tx.entradaPatioIbc.create({
        data: {
          ibcId,
          origem: data.origem,
          status: "PENDENTE",
          abertoPorId: data.abertoPorId,
          abertoEm: data.abertoEm,
        },
      });
      const updated = await tx.ibc.update({
        where: { id: ibcId },
        data: { custodia: "ENTRADA", aptidao: "INAPTO", motivoInaptidao: data.motivoInaptidao },
        select: { identificador: true },
      });
      return {
        id: entrada.id,
        ibcId,
        identificador: updated.identificador,
        origem: data.origem,
        status: "PENDENTE",
        abertoEm: entrada.abertoEm,
        custodia: "ENTRADA",
        aptidao: "INAPTO",
        motivoInaptidao: data.motivoInaptidao,
      };
    } catch (err: unknown) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        throw new AppError({
          message: "Este IBC já tem entrada no pátio pendente",
          statusCode: 409,
          code: "IBC_ENTRADA_JA_ABERTA",
          details: { id: ibcId },
        });
      }
      throw err;
    }
  }

  private async concluirNaTransacao(
    tx: Prisma.TransactionClient,
    ibcId: string,
    decidir: DecidirConclusaoEntrada,
  ): Promise<EntradaPatioConcluida> {
    await tx.$queryRaw`SELECT "id" FROM "Ibc" WHERE "id" = ${ibcId} FOR UPDATE`;
    const entrada = await tx.entradaPatioIbc.findFirst({
      where: { ibcId, status: "PENDENTE" },
      include: {
        ibc: { select: { identificador: true, baixadoEm: true, dataLimite: true, motivoInaptidao: true } },
        inspecoes: {
          orderBy: { inspecionadoEm: "desc" },
          select: { checklistModeloId: true, resultado: true, inspecionadoEm: true },
        },
      },
    });
    const vinculos = entrada
      ? await tx.ibcChecklistVinculo.findMany({
          where: { ibcId, checklistModelo: checklistAtivoDeEntrada },
          orderBy: { checklistModelo: { nome: "asc" } },
          select: { checklistModeloId: true, checklistModelo: { select: { nome: true } } },
        })
      : [];
    const data = decidir(entrada ? toParaConcluir(entrada, vinculos) : null);
    await tx.ibc.update({
      where: { id: ibcId },
      data: { custodia: "PATIO", aptidao: data.aptidao, motivoInaptidao: data.motivoInaptidao },
    });
    const updated = await tx.entradaPatioIbc.update({
      where: { id: data.entradaId },
      data: { status: "CONCLUIDA", concluidoPorId: data.concluidoPorId, concluidoEm: data.concluidoEm },
    });
    return {
      id: updated.id,
      ibcId,
      identificador: entrada?.ibc.identificador ?? "",
      custodia: "PATIO",
      aptidao: data.aptidao,
      motivoInaptidao: data.motivoInaptidao,
      concluidoEm: updated.concluidoEm ?? data.concluidoEm,
    };
  }
}

function toParaConcluir(
  entrada: {
    id: string;
    ibcId: string;
    ibc: { identificador: string; baixadoEm: Date | null; dataLimite: Date | null; motivoInaptidao: IbcRow["motivoInaptidao"] };
    inspecoes: InspecaoDaEntrada[];
  },
  vinculos: Array<{ checklistModeloId: string; checklistModelo: { nome: string } }>,
): EntradaParaConcluir {
  const checklistsAtivos: ChecklistDaEntrada[] = vinculos.map((vinculo) => ({
    checklistModeloId: vinculo.checklistModeloId,
    nome: vinculo.checklistModelo.nome,
  }));
  return {
    id: entrada.id,
    ibcId: entrada.ibcId,
    identificador: entrada.ibc.identificador,
    baixadoEm: entrada.ibc.baixadoEm,
    dataLimite: entrada.ibc.dataLimite,
    motivoInaptidao: entrada.ibc.motivoInaptidao,
    checklistsAtivos,
    inspecoes: entrada.inspecoes,
  };
}

function paraFilaItem(row: EntradaPendenteRow, catalogo: ModeloChecklistEntrada[]): EntradaPatioFilaItem {
  const entrada = {
    id: row.id,
    abertoEm: row.abertoEm,
    inspecionados: row.inspecoes.map((inspecao) => inspecao.checklistModeloId),
  };
  const contexto = {
    ibcId: row.ibcId,
    baixadoEm: row.ibc.baixadoEm,
    produtoId: row.ibc.produtoId,
    aptidao: row.ibc.aptidao,
    motivoInaptidao: row.ibc.motivoInaptidao,
    primeiraInspecaoEm: row.ibc.primeiraInspecaoEm,
    entrada,
    vinculos: row.ibc.checklistVinculos.map((vinculo) => ({
      ...paraModelo(vinculo.checklistModelo),
      vinculadoEm: vinculo.vinculadoEm,
      vinculadoPorId: vinculo.vinculadoPorId,
    })),
    padroes: (row.ibc.produto?.checklistPadroes ?? []).map((padrao) => paraModelo(padrao.checklistModelo)),
    catalogo,
    pedido: null,
  } satisfies ContextoChecklistEntrada;
  const decisao = decidirChecklistEntrada({ ...contexto, entrada });
  const feitas = new Set(entrada.inspecionados);
  return {
    id: row.id,
    ibcId: row.ibcId,
    identificador: row.ibc.identificador,
    origem: row.origem,
    abertoEm: row.abertoEm,
    motivoInaptidao: row.ibc.motivoInaptidao,
    checklists: contexto.vinculos
      .filter(ehChecklistDeEntrada)
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))
      .map((vinculo) => ({
        checklistModeloId: vinculo.checklistModeloId,
        nome: vinculo.nome,
        inspecionada: feitas.has(vinculo.checklistModeloId),
      })),
    ...decisao,
  };
}

function paraModelo(row: ModeloRow): ModeloChecklistEntrada {
  return {
    checklistModeloId: row.id,
    nome: row.nome,
    ativo: row.ativo,
    tipo: row.tipo === "IBC" ? "IBC" : "VISTORIA",
    momentos: ibcChecklistMomento.ordenar(
      row.momentos.filter((momento): momento is IbcChecklistMomento =>
        (ibcChecklistMomento.ordem as readonly string[]).includes(momento),
      ),
    ),
  };
}

function toParaAbrir(row: IbcRow): IbcParaAbrirEntrada {
  return {
    id: row.id,
    identificador: row.identificador,
    baixadoEm: row.baixadoEm,
    custodia: row.custodia,
    aptidao: row.aptidao,
    motivoInaptidao: row.motivoInaptidao,
    dataLimite: row.dataLimite,
    tipoCadastro: row.tipoCadastro,
    aquisicao: row.aquisicao,
  };
}
