import { randomUUID } from "node:crypto";
import { IbcMotivoInaptidao, Prisma, PrismaClient } from "@prisma/client";
import type { EntradaPatioOrigem } from "../types/IbcEntradaPatio.types";
import type { NovoLancamentoSaldoIbc } from "../types/saldoIbc.types";
import type {
  ApontarVendaComando,
  CardChegaramAMaisParaApontar,
  IbcParaApontarVenda,
} from "../useCases/ApontarVendaChegaramAMais.use-case";
import type { VendaChegaramAMaisListaItem } from "../useCases/ListVendasChegaramAMais.use-case";
import prismaInstance from "../../../config/prisma";
import { AppError } from "../../../utils/AppError";
import { isHomologadoPrefixo, resolveIbcPrefixo } from "../services/getIbcIdentifierPrefix";
import { resolverCodRepPedidoFechado } from "../services/resolverCodRepPedidoFechado";
import {
  AbatimentoNoFechamento,
  EfeitoFechamentoIbc,
  FicouNaViagem,
  IbcNoCiclo,
  LinhaChegaramAMais,
  TrocaStageNoFechamento,
} from "../services/planejarFechamentoViagem";
import {
  DestinoConciliacaoIbc,
  ModalidadeConciliacaoIbc,
} from "../services/conciliacaoViagem";

export type ClassificacaoTrocaSalva = "REALIZADA" | "SEM_IDENTIFICADOR" | "FUTURA";

export type MarcaConciliacaoSalva = {
  alocacaoIbcId: string;
  destino: DestinoConciliacaoIbc;
  modalidade: ModalidadeConciliacaoIbc | null;
  numPed: string | null;
  ibcEntradaId: string | null;
  classificacaoTroca?: ClassificacaoTrocaSalva | null;
  ibcVoltouId?: string | null;
  identificadorVoltou?: string | null;
};

export type LinhaChegaramAMaisSalva = LinhaChegaramAMais & {
  identificador: string | null;
};

export type StageTrocaParaCadastro = {
  id: string;
  ibcId: string | null;
  ibcCadastradoId: string | null;
};

export type StageTrocaPendente = {
  id: string;
  codCar: number;
  destino: string;
  situacao: string;
  previsaoSaida: Date;
  viagemFechadaEm: Date;
  identificadorFicou: string | null;
  cliente: string | null;
  codCli: string | null;
  numPed: string | null;
  origem: "TROCA" | "CHEGARAM_A_MAIS";
};

export type ResolucaoCardChegaramAMais = "ABERTURA" | "VENDA" | "CADASTRO_NOVO";

/** Card anônimo lido para o cadastro sem origem. */
export type CardChegaramAMaisParaCadastro = {
  id: string;
  resolucao: ResolucaoCardChegaramAMais | null;
};

/** Leitura do card usada pela Abertura; inclui o container já apontado. */
export type CardChegaramAMaisAbertoLido = CardChegaramAMaisParaCadastro & {
  ibcId: string | null;
};

/** Container em custódia no cliente, candidato a Abertura na busca da empresa. */
export type CandidatoAberturaEmpresaLido = {
  ibcId: string;
  identificador: string;
  custodia: "PATIO" | "EM_VIAGEM" | "ENTRADA" | "CLIENTE";
  motivoBaixa: "VENDA" | "TROCA" | null;
  alocacaoAbertaId: string | null;
  codCli: string | null;
  cliente: string | null;
  numPed: string | null;
};

/** Card anônimo de Chegaram a mais ainda sem resolução na Entrada no pátio. */
export type CardChegaramAMaisPendente = {
  id: string;
  ordem: number;
  criadoEm: Date;
  codCar: number;
  destino: string;
  situacao: string;
  previsaoSaida: Date;
  viagemFechadaEm: Date;
};

export type ChegaramAMaisComEntrada = CardChegaramAMaisPendente & {
  ibcId: string;
};

/** IBC ainda no cliente, ligado ao pedido aberto daquele `codCli`. */
export type IbcNoClienteLido = {
  codCli: string;
  identificador: string;
  grupoCodigo: string | null;
  homologado: boolean;
  corHex: string | null;
  universal: boolean;
};

export type RetornoSemIdSalvo = {
  chaveCliente: string;
  quantidadePapel: number;
  confirmouDivergencia: boolean;
};

export type ExpedicaoParaConciliar = {
  id: string;
  viagemFechadaEm: Date | null;
  viagemFechadaPorId: string | null;
  chegaramAMais: number;
};

export type SalvarConciliacaoData = {
  expedicaoIbcId: string;
  lancadoPorId: string;
  marcas: Array<{
    alocacaoIbcId: string;
    destino: DestinoConciliacaoIbc;
    modalidade: ModalidadeConciliacaoIbc | null;
    numPed: string | null;
    classificacaoTroca?: ClassificacaoTrocaSalva | null;
    ibcVoltouId?: string | null;
  }>;
  retornos: Array<{
    chaveCliente: string;
    quantidadePapel: number;
    confirmouDivergencia: boolean;
  }>;
  chegaramAMais?: number;
  chegaramAMaisLinhas?: LinhaChegaramAMaisSalva[];
};

export interface IIbcConciliacaoRepository {
  findPorCarga(cargaId: string): Promise<ExpedicaoParaConciliar | null>;
  listPedidosFechados(cargaId: string): Promise<unknown>;
  listMarcas(expedicaoIbcId: string): Promise<MarcaConciliacaoSalva[]>;
  listChegaramAMais(expedicaoIbcId: string): Promise<LinhaChegaramAMaisSalva[]>;
  listIbcsNoCiclo(ids: readonly string[]): Promise<IbcNoCiclo[]>;
  findPorIdentificadores(identificadores: readonly string[]): Promise<Array<{ id: string; identificador: string }>>;
  findStage(stageId: string): Promise<StageTrocaParaCadastro | null>;
  listStagesSemCadastro(): Promise<StageTrocaPendente[]>;
  listChegaramAMaisSemResolucao(): Promise<CardChegaramAMaisPendente[]>;
  findCardChegaramAMais(cardId: string): Promise<CardChegaramAMaisParaCadastro | null>;
  resolverCadastroNovo(cardId: string, ibcId: string, entradaPatioIbcId: string): Promise<boolean>;
  listIbcsNoCliente(codClis: readonly string[]): Promise<IbcNoClienteLido[]>;
  vincularCadastroStage(stageId: string, ibcNovoId: string, ibcFicouId: string | null): Promise<boolean>;
  listRetornos(expedicaoIbcId: string): Promise<RetornoSemIdSalvo[]>;
  save(data: SalvarConciliacaoData): Promise<void>;
  vincularEntradaTroca(alocacaoIbcId: string, ibcEntradaId: string): Promise<boolean>;
  fecharViagem(
    cmd: FecharViagemComando,
    abrirEntradas: (tx: Prisma.TransactionClient) => Promise<void>,
  ): Promise<void>;
  carregarParaReabrir(expedicaoId: string): Promise<FotoParaReabrirViagem>;
  reabrirViagem(cmd: ReabrirViagemComando): Promise<void>;
  cancelarInspecaoEntrada(cmd: CancelarInspecaoEntradaComando): Promise<void>;
}

export type FecharViagemComando = {
  expedicaoId: string;
  actorId: string;
  now: Date;
  codCar: number;
  efeitos: EfeitoFechamentoIbc[];
  ficaram: FicouNaViagem[];
  stages: TrocaStageNoFechamento[];
  abatimentos: AbatimentoNoFechamento[];
  chegaramAMais: number;
};

export type EntradaParaReabrir = {
  id: string;
  ibcId: string;
  status: "PENDENTE" | "CONCLUIDA";
  origem: EntradaPatioOrigem;
  abertoEm: Date;
};

export type ContainerParaReabrir = {
  ibcId: string;
  alocacaoIbcId: string | null;
  dataLimite: Date | null;
  motivoInaptidao: IbcMotivoInaptidao | null;
  custodia: "PATIO" | "EM_VIAGEM" | "ENTRADA" | "CLIENTE";
  motivoBaixa: "VENDA" | "TROCA" | null;
  trocaEntradaId: string | null;
  alocacaoEncerradaId: string | null;
};

export type LinhaChegaramAMaisParaReabrir = {
  ibcId: string | null;
  semIdentificador: boolean;
};

export type StageParaReabrir = {
  id: string;
  ibcCadastradoId: string | null;
};

export type SaldoParaReabrir = {
  id: string;
  tipo: "DIVIDA" | "CREDITO_RETORNO" | "ABATIMENTO" | "AJUSTE" | "CREDITO_CONTAINER";
  ibcId: string | null;
  expedicaoIbcId: string | null;
  createdAt: Date;
};

export type OutboxViagemFechadaParaReabrir = {
  id: string;
  publishedAt: Date | null;
};

export type InspecaoParaReabrir = {
  id: string;
  entradaPatioId: string;
};

export type FotoParaReabrirViagem = {
  marcas: MarcaConciliacaoSalva[];
  chegaramAMais: number;
  linhasChegaramAMais: LinhaChegaramAMaisParaReabrir[];
  stages: StageParaReabrir[];
  entradasChegaramAMais: {
    id: string;
    ibcId?: string | null;
    resolucao?: ResolucaoCardChegaramAMais | null;
    entradaPatioIbcId?: string | null;
  }[];
  entradas: EntradaParaReabrir[];
  inspecoes: InspecaoParaReabrir[];
  containers: ContainerParaReabrir[];
  saldos: SaldoParaReabrir[];
  avisoIds: readonly string[];
  outbox: readonly OutboxViagemFechadaParaReabrir[];
};

export type AptidaoReaberturaIbc = {
  aptidao: "APTO" | "INAPTO";
  motivoInaptidao: "DATA_LIMITE" | "AGUARDANDO_INSPECAO" | null;
};

export type EfeitoReaberturaIbc = {
  ibcId: string;
  alocacaoIbcId: string | null;
  custodia: "EM_VIAGEM" | "CLIENTE" | "PATIO";
  aptidao: AptidaoReaberturaIbc | null;
  motivoBaixa: "VENDA" | null;
  atualizarBaixa: boolean;
  limparPrazo: boolean;
  limparTrocaEntrada: boolean;
  reabrirAlocacao: boolean;
};

export type ReabrirViagemComando = {
  expedicaoId: string;
  entradaIds: readonly string[];
  efeitos: readonly EfeitoReaberturaIbc[];
  stageIds: readonly string[];
  saldoIds: readonly string[];
  avisoIds: readonly string[];
  outboxIds: readonly string[];
  entradaChegaramAMaisIds: readonly string[];
};

export type CancelarInspecaoEntradaComando = {
  expedicaoId: string;
  entradaIds: readonly string[];
  ibcIdsDevolverEntrada: readonly string[];
};

export class IbcConciliacaoRepository implements IIbcConciliacaoRepository {
  constructor(private readonly prisma: PrismaClient = prismaInstance) {}

  async findPorCarga(cargaId: string): Promise<ExpedicaoParaConciliar | null> {
    const row = await this.prisma.expedicaoIbc.findUnique({ where: { cargaId } });
    if (!row) return null;
    return {
      id: row.id,
      viagemFechadaEm: row.viagemFechadaEm,
      viagemFechadaPorId: row.viagemFechadaPorId,
      chegaramAMais: row.chegaramAMais,
    };
  }

  async listPedidosFechados(cargaId: string): Promise<unknown> {
    const fechada = await this.prisma.cargasFechadas.findFirst({
      where: { cargaId },
      orderBy: { createdAt: "desc" },
      select: { pedidos: true },
    });
    return fechada?.pedidos ?? [];
  }

  async listMarcas(expedicaoIbcId: string): Promise<MarcaConciliacaoSalva[]> {
    const rows = await this.prisma.conciliacaoViagemIbc.findMany({
      where: { expedicaoIbcId },
      include: { ibcVoltou: { select: { identificador: true } } },
    });
    return rows.map((row) => ({
      alocacaoIbcId: row.alocacaoIbcId,
      destino: row.destino,
      modalidade: row.modalidade,
      numPed: row.numPed,
      ibcEntradaId: row.ibcEntradaId,
      classificacaoTroca: row.classificacaoTroca,
      ibcVoltouId: row.ibcVoltouId,
      identificadorVoltou: row.ibcVoltou?.identificador ?? null,
    }));
  }

  async listChegaramAMais(expedicaoIbcId: string): Promise<LinhaChegaramAMaisSalva[]> {
    const rows = await this.prisma.conciliacaoChegaramAMais.findMany({
      where: { expedicaoIbcId },
      orderBy: { ordem: "asc" },
      include: { ibc: { select: { identificador: true } } },
    });
    return rows.map((row) => ({
      ibcId: row.ibcId,
      semIdentificador: row.semIdentificador,
      identificador: row.ibc?.identificador ?? null,
    }));
  }

  async listIbcsNoCiclo(ids: readonly string[]): Promise<IbcNoCiclo[]> {
    const unicos = [...new Set(ids)];
    if (unicos.length === 0) return [];
    const [rows, lancamentos] = await Promise.all([
      this.prisma.ibc.findMany({
        where: { id: { in: unicos } },
        include: {
          alocacoes: {
            where: { encerradaEm: null },
            orderBy: { alocadoEm: "desc" },
            take: 1,
            include: {
              carga: {
                include: {
                  pedidosIbc: true,
                  CargasFechadas: { orderBy: { createdAt: "desc" }, take: 1, select: { pedidos: true } },
                },
              },
            },
          },
        },
      }),
      this.prisma.ibcSaldoLancamento.findMany({
        where: { ibcId: { in: unicos }, tipo: { in: ["DIVIDA", "CREDITO_RETORNO"] } },
        orderBy: { createdAt: "asc" },
      }),
    ]);
    const creditadas = new Set(
      lancamentos
        .filter((item) => item.tipo === "CREDITO_RETORNO" && item.ibcId && item.expedicaoIbcId)
        .map((item) => `${item.expedicaoIbcId}:${item.ibcId}`),
    );
    return rows.map((row) => {
      const alocacao = row.alocacoes[0];
      const foto = alocacao?.numPed
        ? alocacao.carga.pedidosIbc.find((pedido) => pedido.numPed === alocacao.numPed)
        : undefined;
      const pedidosFechados = alocacao?.carga.CargasFechadas[0]?.pedidos;
      const divida = lancamentos.find((item) => (
        item.tipo === "DIVIDA"
        && item.ibcId === row.id
        && item.expedicaoIbcId
        && !creditadas.has(`${item.expedicaoIbcId}:${item.ibcId}`)
      ));
      return {
        id: row.id,
        identificador: row.identificador,
        custodia: row.custodia,
        motivoBaixa: row.motivoBaixa,
        alocacaoAbertaId: alocacao?.id ?? null,
        dividaAberta: divida?.expedicaoIbcId ? {
          expedicaoIbcId: divida.expedicaoIbcId,
          codRep: divida.codRep,
          codCli: divida.codCli,
          cliente: divida.cliente,
          numPed: divida.numPed,
          identificador: divida.identificador,
          codCar: divida.codCar,
        } : null,
        codRepSaida: alocacao?.numPed ? resolverCodRepPedidoFechado(pedidosFechados, alocacao.numPed) : null,
        codCliSaida: foto?.codCli ?? null,
        clienteSaida: foto?.cliente ?? null,
        numPedSaida: alocacao?.numPed ?? null,
      };
    });
  }

  async findPorIdentificadores(
    identificadores: readonly string[],
  ): Promise<Array<{ id: string; identificador: string }>> {
    const chaves = [...new Set(identificadores.map((item) => item.trim()).filter((item) => item.length > 0))];
    if (chaves.length === 0) return [];
    return this.prisma.ibc.findMany({
      where: {
        OR: chaves.map((identificador) => ({ identificador: { equals: identificador, mode: "insensitive" } })),
      },
      select: { id: true, identificador: true },
    });
  }

  async listRetornos(expedicaoIbcId: string): Promise<RetornoSemIdSalvo[]> {
    const rows = await this.prisma.conciliacaoRetornoSemId.findMany({ where: { expedicaoIbcId } });
    return rows.map((row) => ({
      chaveCliente: row.chaveCliente,
      quantidadePapel: row.quantidadePapel,
      confirmouDivergencia: row.confirmouDivergencia,
    }));
  }

  async vincularEntradaTroca(alocacaoIbcId: string, ibcEntradaId: string): Promise<boolean> {
    const updated = await this.prisma.conciliacaoViagemIbc.updateMany({
      where: { alocacaoIbcId, destino: "TROCA", ibcEntradaId: null },
      data: { ibcEntradaId },
    });
    return updated.count === 1;
  }

  async save(data: SalvarConciliacaoData): Promise<void> {
    const idsMarcados = data.marcas.map((marca) => marca.alocacaoIbcId);
    const ops: Prisma.PrismaPromise<unknown>[] = [
      this.prisma.conciliacaoViagemIbc.deleteMany({
        where: { expedicaoIbcId: data.expedicaoIbcId, ibcEntradaId: null, alocacaoIbcId: { notIn: idsMarcados } },
      }),
      this.prisma.alocacaoIbc.updateMany({
        where: { expedicaoIbcId: data.expedicaoIbcId, id: { notIn: idsMarcados } },
        data: { numPed: null },
      }),
    ];
    if (data.chegaramAMais != null) {
      ops.push(this.prisma.conciliacaoChegaramAMais.deleteMany({ where: { expedicaoIbcId: data.expedicaoIbcId } }));
      ops.push(
        this.prisma.expedicaoIbc.update({
          where: { id: data.expedicaoIbcId },
          data: { chegaramAMais: data.chegaramAMais },
        }),
      );
    }
    ops.push(
      ...data.marcas.map((marca) =>
        this.prisma.conciliacaoViagemIbc.upsert({
          where: { alocacaoIbcId: marca.alocacaoIbcId },
          create: {
            expedicaoIbcId: data.expedicaoIbcId,
            alocacaoIbcId: marca.alocacaoIbcId,
            destino: marca.destino,
            modalidade: marca.modalidade,
            numPed: marca.numPed,
            classificacaoTroca: marca.destino === "TROCA" ? marca.classificacaoTroca ?? null : null,
            ibcVoltouId: marca.destino === "TROCA" ? marca.ibcVoltouId ?? null : null,
            lancadoPorId: data.lancadoPorId,
          },
          update: {
            destino: marca.destino,
            modalidade: marca.modalidade,
            numPed: marca.numPed,
            classificacaoTroca: marca.destino === "TROCA" ? marca.classificacaoTroca ?? null : null,
            ibcVoltouId: marca.destino === "TROCA" ? marca.ibcVoltouId ?? null : null,
            lancadoPorId: data.lancadoPorId,
          },
        }),
      ),
      ...data.marcas.map((marca) =>
        this.prisma.alocacaoIbc.update({
          where: { id: marca.alocacaoIbcId },
          data: { numPed: marca.numPed },
        }),
      ),
      ...data.retornos.map((retorno) =>
        this.prisma.conciliacaoRetornoSemId.upsert({
          where: {
            expedicaoIbcId_chaveCliente: {
              expedicaoIbcId: data.expedicaoIbcId,
              chaveCliente: retorno.chaveCliente,
            },
          },
          create: {
            expedicaoIbcId: data.expedicaoIbcId,
            chaveCliente: retorno.chaveCliente,
            quantidadePapel: retorno.quantidadePapel,
            confirmouDivergencia: retorno.confirmouDivergencia,
            lancadoPorId: data.lancadoPorId,
          },
          update: {
            quantidadePapel: retorno.quantidadePapel,
            confirmouDivergencia: retorno.confirmouDivergencia,
            lancadoPorId: data.lancadoPorId,
          },
        }),
      ),
    );
    await this.prisma.$transaction(ops);
  }

  async fecharViagem(
    cmd: FecharViagemComando,
    abrirEntradas: (tx: Prisma.TransactionClient) => Promise<void>,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const locked = await tx.expedicaoIbc.updateMany({
        where: { id: cmd.expedicaoId, viagemFechadaEm: null },
        data: { viagemFechadaPorId: cmd.actorId, viagemFechadaEm: cmd.now },
      });
      if (locked.count !== 1) {
        throw new AppError({ message: "A viagem já foi fechada", statusCode: 409, code: "IBC_VIAGEM_JA_FECHADA", details: { expedicaoId: cmd.expedicaoId } });
      }
      if (cmd.chegaramAMais > 0) {
        await tx.entradaChegaramAMais.createMany({
          data: Array.from({ length: cmd.chegaramAMais }, (_, ordem) => ({
            expedicaoIbcId: cmd.expedicaoId,
            ordem,
          })),
        });
      }
      if (cmd.stages.length > 0) {
        await tx.conciliacaoTrocaStage.createMany({
          data: cmd.stages.map((stage) => ({
            expedicaoIbcId: cmd.expedicaoId,
            alocacaoIbcId: stage.alocacaoIbcId,
            ibcId: stage.ibcId,
            numPed: stage.numPed,
            codCli: stage.codCli,
            cliente: stage.cliente,
            identificadorFicou: stage.identificadorFicou,
            origem: stage.origem,
          })),
        });
      }
      for (const abatimento of cmd.abatimentos) {
        if (abatimento.limparMotivoBaixa) {
          await tx.ibc.update({
            where: { id: abatimento.ibcId },
            data: { motivoBaixa: null, baixaViagemEm: null },
          });
        }
        if (abatimento.alocacaoId) {
          await tx.alocacaoIbc.update({
            where: { id: abatimento.alocacaoId },
            data: { encerradaEm: cmd.now },
          });
        }
      }
      await abrirEntradas(tx);
      for (const efeito of cmd.efeitos) {
        if (efeito.custodia || efeito.motivoBaixa || efeito.trocaEntradaId) {
          await tx.ibc.update({
            where: { id: efeito.ibcId },
            data: {
              ...(efeito.custodia ? { custodia: efeito.custodia } : {}),
              ...(efeito.motivoBaixa ? { motivoBaixa: efeito.motivoBaixa, baixaViagemEm: cmd.now } : {}),
              ...(efeito.trocaEntradaId ? { trocaEntradaId: efeito.trocaEntradaId } : {}),
            },
          });
        }
        if (efeito.encerrarAlocacao || efeito.emprestimoIniciadoEm) {
          await tx.alocacaoIbc.update({
            where: { id: efeito.alocacaoIbcId },
            data: efeito.encerrarAlocacao
              ? { encerradaEm: cmd.now }
              : { emprestimoIniciadoEm: efeito.emprestimoIniciadoEm, emprestimoVenceEm: efeito.emprestimoVenceEm },
          });
        }
      }
      await tx.outboxEvent.create({
        data: {
          id: randomUUID(),
          eventType: "ViagemIbcFechada",
          aggregateType: "ExpedicaoIbc",
          aggregateId: cmd.expedicaoId,
          occurredAt: cmd.now,
          payload: {
            expedicaoIbcId: cmd.expedicaoId,
            codCar: cmd.codCar,
            fechadaPorId: cmd.actorId,
            fechadaEm: cmd.now.toISOString(),
            ficaram: cmd.ficaram,
          },
        },
      });
    });
  }

  async findStage(stageId: string): Promise<StageTrocaParaCadastro | null> {
    const row = await this.prisma.conciliacaoTrocaStage.findUnique({ where: { id: stageId } });
    if (!row) return null;
    return { id: row.id, ibcId: row.ibcId, ibcCadastradoId: row.ibcCadastradoId };
  }

  async listStagesSemCadastro(): Promise<StageTrocaPendente[]> {
    const rows = await this.prisma.conciliacaoTrocaStage.findMany({
      where: { ibcCadastradoId: null, origem: "TROCA" },
      include: {
        expedicao: {
          include: {
            carga: {
              include: {
                pedidosIbc: { select: { numPed: true, codCli: true, cliente: true } },
              },
            },
          },
        },
      },
    });
    return rows.flatMap((row) => {
      const fechadaEm = row.expedicao.viagemFechadaEm;
      if (!fechadaEm) return [];
      const identificado = identificarClienteDoStage(
        { cliente: row.cliente, codCli: row.codCli, numPed: row.numPed },
        row.expedicao.carga.pedidosIbc,
      );
      return [{
        id: row.id,
        codCar: row.expedicao.carga.codCar,
        destino: row.expedicao.carga.destino,
        situacao: row.expedicao.carga.situacao,
        previsaoSaida: row.expedicao.carga.previsaoSaida,
        viagemFechadaEm: fechadaEm,
        identificadorFicou: row.identificadorFicou,
        cliente: identificado.cliente,
        codCli: identificado.codCli,
        numPed: row.numPed,
        origem: row.origem,
      }];
    });
  }

  async listChegaramAMaisSemResolucao(): Promise<CardChegaramAMaisPendente[]> {
    const rows = await this.prisma.entradaChegaramAMais.findMany({
      where: { resolucao: null },
      include: { expedicao: { include: { carga: true } } },
      orderBy: [{ expedicaoIbcId: "asc" }, { ordem: "asc" }],
    });
    return rows.flatMap((row) => {
      const fechadaEm = row.expedicao.viagemFechadaEm;
      if (!fechadaEm) return [];
      return [{
        id: row.id,
        ordem: row.ordem,
        criadoEm: row.criadoEm,
        codCar: row.expedicao.carga.codCar,
        destino: row.expedicao.carga.destino,
        situacao: row.expedicao.carga.situacao,
        previsaoSaida: row.expedicao.carga.previsaoSaida,
        viagemFechadaEm: fechadaEm,
      }];
    });
  }

  async findCardChegaramAMais(cardId: string): Promise<CardChegaramAMaisAbertoLido | null> {
    const row = await this.prisma.entradaChegaramAMais.findUnique({
      where: { id: cardId },
      select: { id: true, resolucao: true, ibcId: true },
    });
    if (!row) return null;
    return { id: row.id, resolucao: row.resolucao, ibcId: row.ibcId };
  }

  async resolverCadastroNovo(cardId: string, ibcId: string, entradaPatioIbcId: string): Promise<boolean> {
    const claimed = await this.prisma.entradaChegaramAMais.updateMany({
      where: { id: cardId, resolucao: null },
      data: { resolucao: "CADASTRO_NOVO", ibcId, entradaPatioIbcId },
    });
    return claimed.count === 1;
  }

  async listIbcsNoCliente(codClis: readonly string[]): Promise<IbcNoClienteLido[]> {
    const pedidos = codClisUnicos(codClis);
    if (pedidos.length === 0) return [];
    const permitidos = new Set(pedidos);
    const rows = await this.prisma.ibc.findMany({
      where: {
        custodia: "CLIENTE",
        motivoBaixa: null,
        baixadoEm: null,
        convertedToContainerId: null,
        alocacoes: {
          some: {
            encerradaEm: null,
            carga: { pedidosIbc: { some: { codCli: { in: pedidos } } } },
          },
        },
      },
      select: ibcNoClienteSelect,
    });

    const vistos = new Set<string>();
    const lidos: IbcNoClienteLido[] = [];
    for (const row of rows) {
      const placa = placaNoCliente(row);
      for (const alocacao of row.alocacoes) {
        const codCli = codCliDoPedidoAberto(alocacao, permitidos);
        if (!codCli) continue;
        const chave = `${codCli}\u0000${placa.identificador}`;
        if (vistos.has(chave)) continue;
        vistos.add(chave);
        lidos.push({ ...placa, codCli });
      }
    }
    return lidos;
  }

  async vincularCadastroStage(stageId: string, ibcNovoId: string, ibcFicouId: string | null): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const stage = await tx.conciliacaoTrocaStage.updateMany({
        where: { id: stageId, ibcCadastradoId: null },
        data: { ibcCadastradoId: ibcNovoId },
      });
      if (stage.count !== 1) return false;
      if (!ibcFicouId) return true;
      const link = await tx.ibc.updateMany({
        where: { id: ibcFicouId, trocaEntradaId: null },
        data: { trocaEntradaId: ibcNovoId },
      });
      if (link.count !== 1) {
        await tx.conciliacaoTrocaStage.update({ where: { id: stageId }, data: { ibcCadastradoId: null } });
        return false;
      }
      return true;
    });
  }

  async carregarParaReabrir(expedicaoId: string): Promise<FotoParaReabrirViagem> {
    const expedicao = await this.prisma.expedicaoIbc.findUnique({
      where: { id: expedicaoId },
      select: {
        viagemFechadaEm: true,
        chegaramAMais: true,
        conciliacoes: {
          select: {
            alocacaoIbcId: true,
            destino: true,
            modalidade: true,
            numPed: true,
            ibcEntradaId: true,
            classificacaoTroca: true,
            ibcVoltouId: true,
            alocacao: { select: { ibc: { select: ibcParaReabrirSelect } } },
          },
        },
        chegaramAMaisLinhas: { select: { ibcId: true, semIdentificador: true } },
        entradasChegaramAMais: {
          select: { id: true, ibcId: true, resolucao: true, entradaPatioIbcId: true },
          orderBy: { ordem: "asc" },
        },
        trocaStages: { select: { id: true, ibcCadastradoId: true } },
        avisosRepresentante: { select: { id: true } },
      },
    });
    if (!expedicao) return fotoVaziaParaReabrir();

    const saidas = new Set(expedicao.conciliacoes.map((row) => row.alocacao.ibc.id));
    const extras = new Set<string>();
    for (const row of expedicao.conciliacoes) {
      if (row.ibcVoltouId && !saidas.has(row.ibcVoltouId)) extras.add(row.ibcVoltouId);
      if (row.ibcEntradaId && !saidas.has(row.ibcEntradaId)) extras.add(row.ibcEntradaId);
    }
    for (const linha of expedicao.chegaramAMaisLinhas) {
      if (linha.ibcId && !saidas.has(linha.ibcId)) extras.add(linha.ibcId);
    }
    for (const card of expedicao.entradasChegaramAMais) {
      if (card.ibcId && !saidas.has(card.ibcId)) extras.add(card.ibcId);
    }
    const extraIds = [...extras];
    const ibcIds = [...saidas, ...extraIds];
    const extrasIbc = extraIds.length === 0
      ? []
      : await this.prisma.ibc.findMany({ where: { id: { in: extraIds } }, select: ibcParaReabrirSelect });
    const alocacoesEncerradas = expedicao.viagemFechadaEm && extraIds.length > 0
      ? await this.prisma.alocacaoIbc.findMany({
        where: { ibcId: { in: extraIds }, encerradaEm: expedicao.viagemFechadaEm },
        select: { id: true, ibcId: true },
      })
      : [];
    const vinculadasAoCard = new Set(
      expedicao.entradasChegaramAMais.flatMap((card) => (card.entradaPatioIbcId ? [card.entradaPatioIbcId] : [])),
    );
    const entradaIdsDoCard = [...vinculadasAoCard];
    const entradas = ibcIds.length === 0 && entradaIdsDoCard.length === 0
      ? []
      : await this.prisma.entradaPatioIbc.findMany({
        where: {
          OR: [
            ...(ibcIds.length > 0 ? [{ ibcId: { in: ibcIds } }] : []),
            ...(entradaIdsDoCard.length > 0 ? [{ id: { in: entradaIdsDoCard } }] : []),
          ],
        },
        select: { id: true, ibcId: true, status: true, origem: true, abertoEm: true },
      });
    const inspecoes = entradas.length === 0
      ? []
      : await this.prisma.ibcInspecao.findMany({
        where: { entradaPatioId: { in: entradas.map((entrada) => entrada.id) } },
        select: { id: true, entradaPatioId: true },
      });
    const saldos = await this.prisma.ibcSaldoLancamento.findMany({
      where: ibcIds.length === 0
        ? { expedicaoIbcId: expedicaoId }
        : { OR: [{ expedicaoIbcId: expedicaoId }, { ibcId: { in: ibcIds } }] },
      select: { id: true, tipo: true, ibcId: true, expedicaoIbcId: true, createdAt: true },
    });
    const outbox = await this.prisma.outboxEvent.findMany({
      where: { eventType: "ViagemIbcFechada", aggregateType: "ExpedicaoIbc", aggregateId: expedicaoId },
      select: { id: true, publishedAt: true },
    });
    const encerradaPorIbc = new Map(alocacoesEncerradas.map((row) => [row.ibcId, row.id]));
    return {
      marcas: expedicao.conciliacoes.map((row) => ({
        alocacaoIbcId: row.alocacaoIbcId,
        destino: row.destino,
        modalidade: row.modalidade,
        numPed: row.numPed,
        ibcEntradaId: row.ibcEntradaId,
        classificacaoTroca: row.classificacaoTroca,
        ibcVoltouId: row.ibcVoltouId,
      })),
      chegaramAMais: expedicao.chegaramAMais,
      linhasChegaramAMais: expedicao.chegaramAMaisLinhas,
      entradasChegaramAMais: expedicao.entradasChegaramAMais,
      stages: expedicao.trocaStages,
      entradas: entradas.flatMap((entrada) => entradaDaReabertura(entrada, vinculadasAoCard)),
      inspecoes: inspecoes.flatMap((row) => (
        row.entradaPatioId ? [{ id: row.id, entradaPatioId: row.entradaPatioId }] : []
      )),
      containers: [
        ...expedicao.conciliacoes.map((row) => containerParaReabrir(row.alocacao.ibc, row.alocacaoIbcId, null)),
        ...extrasIbc.map((ibc) => containerParaReabrir(ibc, null, encerradaPorIbc.get(ibc.id) ?? null)),
      ],
      saldos,
      avisoIds: expedicao.avisosRepresentante.map((aviso) => aviso.id),
      outbox,
    };
  }

  async reabrirViagem(cmd: ReabrirViagemComando): Promise<void> {
    const entradaIds = [...cmd.entradaIds];
    const stageIds = [...cmd.stageIds];
    const cardIds = [...cmd.entradaChegaramAMaisIds];
    const saldoIds = [...cmd.saldoIds];
    const avisoIds = [...cmd.avisoIds];
    const outboxIds = [...cmd.outboxIds];
    await this.prisma.$transaction(async (tx) => {
      const locked = await tx.expedicaoIbc.updateMany({
        where: { id: cmd.expedicaoId, viagemFechadaEm: { not: null } },
        data: { viagemFechadaPorId: null, viagemFechadaEm: null },
      });
      if (locked.count !== 1) {
        throw new AppError({
          message: "A viagem não está fechada",
          statusCode: 409,
          code: "IBC_VIAGEM_NAO_FECHADA",
          details: { expedicaoId: cmd.expedicaoId },
        });
      }
      if (entradaIds.length > 0) {
        await tx.entradaChegaramAMais.updateMany({
          where: { entradaPatioIbcId: { in: entradaIds } },
          data: { entradaPatioIbcId: null },
        });
        const entradas = await tx.entradaPatioIbc.findMany({
          where: { id: { in: entradaIds } },
          select: { id: true, status: true },
        });
        const aindaPendentes = entradas.length === entradaIds.length
          && entradas.every((entrada) => entrada.status === "PENDENTE");
        if (!aindaPendentes) {
          throw new AppError({
            message: "Uma entrada deste fechamento já foi concluída",
            statusCode: 409,
            code: "IBC_REABERTURA_ENTRADA_CONCLUIDA",
            details: { expedicaoId: cmd.expedicaoId },
          });
        }
        await tx.ibcInspecao.deleteMany({ where: { entradaPatioId: { in: entradaIds } } });
        await tx.entradaPatioIbc.deleteMany({ where: { id: { in: entradaIds } } });
      }
      if (cardIds.length > 0) {
        await tx.entradaChegaramAMais.deleteMany({
          where: { id: { in: cardIds }, expedicaoIbcId: cmd.expedicaoId, resolucao: null },
        });
      }
      if (stageIds.length > 0) {
        const cadastrado = await tx.conciliacaoTrocaStage.count({
          where: { id: { in: stageIds }, ibcCadastradoId: { not: null } },
        });
        if (cadastrado > 0) {
          throw new AppError({
            message: "Um stage de troca desta viagem já foi cadastrado",
            statusCode: 409,
            code: "IBC_REABERTURA_STAGE_CADASTRADO",
            details: { expedicaoId: cmd.expedicaoId },
          });
        }
        await tx.conciliacaoTrocaStage.deleteMany({ where: { id: { in: stageIds } } });
      }
      if (saldoIds.length > 0) {
        await tx.ibcSaldoLancamento.deleteMany({ where: { id: { in: saldoIds } } });
      }
      if (avisoIds.length > 0) {
        await tx.avisoRepresentanteIbc.deleteMany({ where: { id: { in: avisoIds } } });
      }
      if (outboxIds.length > 0) {
        await tx.outboxEvent.deleteMany({ where: { id: { in: outboxIds }, publishedAt: null } });
      }
      for (const efeito of cmd.efeitos) {
        await tx.ibc.update({
          where: { id: efeito.ibcId },
          data: {
            custodia: efeito.custodia,
            ...(efeito.aptidao
              ? { aptidao: efeito.aptidao.aptidao, motivoInaptidao: efeito.aptidao.motivoInaptidao }
              : {}),
            ...(efeito.atualizarBaixa ? { motivoBaixa: efeito.motivoBaixa, baixaViagemEm: null } : {}),
            ...(efeito.limparTrocaEntrada ? { trocaEntradaId: null } : {}),
          },
        });
        if (efeito.alocacaoIbcId && (efeito.reabrirAlocacao || efeito.limparPrazo)) {
          await tx.alocacaoIbc.update({
            where: { id: efeito.alocacaoIbcId },
            data: {
              ...(efeito.reabrirAlocacao ? { encerradaEm: null } : {}),
              ...(efeito.limparPrazo ? { emprestimoIniciadoEm: null, emprestimoVenceEm: null } : {}),
            },
          });
        }
      }
    });
  }

  async cancelarInspecaoEntrada(cmd: CancelarInspecaoEntradaComando): Promise<void> {
    const entradaIds = [...cmd.entradaIds];
    const ibcIds = [...cmd.ibcIdsDevolverEntrada];
    await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "ExpedicaoIbc"
        WHERE "id" = ${cmd.expedicaoId} AND "viagemFechadaEm" IS NOT NULL
        FOR UPDATE
      `;
      if (locked.length !== 1) {
        throw new AppError({
          message: "A viagem não está fechada",
          statusCode: 409,
          code: "IBC_VIAGEM_NAO_FECHADA",
          details: { expedicaoId: cmd.expedicaoId },
        });
      }
      if (entradaIds.length > 0) {
        await tx.entradaChegaramAMais.updateMany({
          where: { expedicaoIbcId: cmd.expedicaoId, entradaPatioIbcId: { in: entradaIds } },
          data: { entradaPatioIbcId: null },
        });
        await tx.ibcInspecao.deleteMany({ where: { entradaPatioId: { in: entradaIds } } });
        await tx.entradaPatioIbc.deleteMany({ where: { id: { in: entradaIds } } });
      }
      if (ibcIds.length > 0) {
        await tx.ibc.updateMany({
          where: { id: { in: ibcIds }, custodia: "PATIO" },
          data: { custodia: "ENTRADA" },
        });
      }
    });
  }

  async findCard(cardId: string): Promise<CardChegaramAMaisParaApontar | null> {
    const row = await this.prisma.entradaChegaramAMais.findUnique({
      where: { id: cardId },
      include: { expedicao: { select: { carga: { select: { codCar: true } } } } },
    });
    if (!row) return null;
    return {
      id: row.id,
      expedicaoIbcId: row.expedicaoIbcId,
      codCar: row.expedicao.carga.codCar,
      resolucao: row.resolucao,
      ibcId: row.ibcId,
      entradaPatioIbcId: row.entradaPatioIbcId,
    };
  }

  async findIbcPorIdentificador(identificador: string): Promise<IbcParaApontarVenda | null> {
    const chave = identificador.trim();
    if (chave.length === 0) return null;
    const row = await this.prisma.ibc.findFirst({
      where: { identificador: { equals: chave, mode: "insensitive" } },
      select: { id: true, baixadoEm: true },
    });
    if (!row || row.baixadoEm) return null;
    const [ciclo] = await this.listIbcsNoCiclo([row.id]);
    if (!ciclo) return null;
    const ocupado = await this.prisma.entradaChegaramAMais.findFirst({
      where: { ibcId: ciclo.id },
      select: { id: true },
    });
    return {
      id: ciclo.id,
      identificador: ciclo.identificador,
      baixadoEm: row.baixadoEm,
      custodia: ciclo.custodia,
      motivoBaixa: ciclo.motivoBaixa,
      alocacaoAbertaId: ciclo.alocacaoAbertaId,
      codRepSaida: ciclo.codRepSaida,
      codCliSaida: ciclo.codCliSaida,
      clienteSaida: ciclo.clienteSaida,
      numPedSaida: ciclo.numPedSaida,
      ocupadoPorOutroCard: ocupado != null,
    };
  }

  async listVendasPorIdentificador(termo: string): Promise<VendaChegaramAMaisListaItem[]> {
    const q = termo.trim();
    if (q.length === 0) return [];
    const rows = await this.prisma.ibc.findMany({
      where: {
        baixadoEm: null,
        motivoBaixa: "VENDA",
        identificador: { contains: q, mode: "insensitive" },
      },
      orderBy: { identificador: "asc" },
      take: 20,
      include: {
        alocacoes: {
          where: { encerradaEm: null },
          orderBy: { alocadoEm: "desc" },
          take: 1,
          include: {
            carga: {
              include: {
                pedidosIbc: { select: { numPed: true, cliente: true } },
                CargasFechadas: { orderBy: { createdAt: "desc" }, take: 1, select: { pedidos: true } },
              },
            },
          },
        },
      },
    });
    return rows.map((row) => {
      const alocacao = row.alocacoes[0];
      const foto = alocacao?.numPed
        ? alocacao.carga.pedidosIbc.find((pedido) => pedido.numPed === alocacao.numPed)
        : undefined;
      const pedidosFechados = alocacao?.carga.CargasFechadas[0]?.pedidos;
      return {
        ibcId: row.id,
        identificador: row.identificador,
        cliente: foto?.cliente ?? null,
        codRep: alocacao?.numPed ? resolverCodRepPedidoFechado(pedidosFechados, alocacao.numPed) : null,
        numPed: alocacao?.numPed ?? null,
      };
    });
  }

  async listChegaramAMaisComEntrada(): Promise<ChegaramAMaisComEntrada[]> {
    const rows = await this.prisma.entradaChegaramAMais.findMany({
      where: {
        resolucao: { not: null },
        ibcId: { not: null },
        entradaPatio: { is: { status: "PENDENTE" } },
      },
      include: { expedicao: { include: { carga: true } } },
      orderBy: [{ expedicaoIbcId: "asc" }, { ordem: "asc" }],
    });
    return rows.flatMap((row) => {
      const fechadaEm = row.expedicao.viagemFechadaEm;
      if (!fechadaEm || !row.ibcId) return [];
      return [{
        id: row.id,
        ordem: row.ordem,
        criadoEm: row.criadoEm,
        codCar: row.expedicao.carga.codCar,
        destino: row.expedicao.carga.destino,
        situacao: row.expedicao.carga.situacao,
        previsaoSaida: row.expedicao.carga.previsaoSaida,
        viagemFechadaEm: fechadaEm,
        ibcId: row.ibcId,
      }];
    });
  }


  async listCandidatosAberturaEmpresa(): Promise<CandidatoAberturaEmpresaLido[]> {
    const rows = await this.prisma.ibc.findMany({
      where: {
        custodia: "CLIENTE",
        motivoBaixa: null,
        baixadoEm: null,
        convertedToContainerId: null,
        alocacoes: { some: { encerradaEm: null } },
      },
      orderBy: { identificador: "asc" },
      select: {
        id: true,
        identificador: true,
        custodia: true,
        motivoBaixa: true,
        alocacoes: {
          where: { encerradaEm: null },
          orderBy: { alocadoEm: "desc" },
          take: 1,
          select: {
            id: true,
            numPed: true,
            carga: { select: { pedidosIbc: { select: { numPed: true, codCli: true, cliente: true } } } },
          },
        },
      },
    });
    return rows.flatMap((row) => {
      const alocacao = row.alocacoes[0];
      if (!alocacao) return [];
      const pedido = alocacao.numPed
        ? alocacao.carga.pedidosIbc.find((item) => item.numPed === alocacao.numPed)
        : undefined;
      return [{
        ibcId: row.id,
        identificador: row.identificador,
        custodia: row.custodia,
        motivoBaixa: row.motivoBaixa,
        alocacaoAbertaId: alocacao.id,
        codCli: pedido?.codCli ?? null,
        cliente: pedido?.cliente ?? null,
        numPed: alocacao.numPed,
      }];
    });
  }

  async apontarAberturaChegaramAMais(
    cmd: {
      cardId: string;
      ibcId: string;
      alocacaoId: string | null;
      now: Date;
      credito: NovoLancamentoSaldoIbc | null;
    },
    abrirEntrada: (tx: Prisma.TransactionClient) => Promise<{ id: string }>,
  ): Promise<{ entradaPatioId: string } | "ausente" | "resolvido" | "ocupado"> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const card = await tx.entradaChegaramAMais.findUnique({
          where: { id: cmd.cardId },
          select: { id: true, resolucao: true },
        });
        if (!card) return "ausente";
        if (card.resolucao != null) return "resolvido";
        const ocupado = await tx.entradaChegaramAMais.findFirst({
          where: { ibcId: cmd.ibcId },
          select: { id: true },
        });
        if (ocupado) return "ocupado";
        const claimed = await tx.entradaChegaramAMais.updateMany({
          where: { id: cmd.cardId, resolucao: null },
          data: { ibcId: cmd.ibcId, resolucao: "ABERTURA" },
        });
        if (claimed.count !== 1) return "resolvido";
        if (cmd.alocacaoId) {
          await tx.alocacaoIbc.update({
            where: { id: cmd.alocacaoId },
            data: { encerradaEm: cmd.now },
          });
        }
        const entrada = await abrirEntrada(tx);
        if (cmd.credito) {
          await tx.ibcSaldoLancamento.create({ data: { ...cmd.credito } });
        }
        await tx.entradaChegaramAMais.update({
          where: { id: cmd.cardId },
          data: { entradaPatioIbcId: entrada.id },
        });
        return { entradaPatioId: entrada.id };
      });
    } catch (err: unknown) {
      if (uniqueDoCard(err)) return "ocupado";
      throw err;
    }
  }

  async apontarVenda(
    cmd: ApontarVendaComando,
    abrirEntrada: (tx: Prisma.TransactionClient) => Promise<{ id: string }>,
  ): Promise<{ entradaPatioIbcId: string }> {
    return this.prisma.$transaction(async (tx) => {
      const card = await tx.entradaChegaramAMais.findUnique({ where: { id: cmd.cardId } });
      if (!card) {
        throw new AppError({
          message: "Card de Chegaram a mais não encontrado",
          statusCode: 404,
          code: "IBC_CHEGARAM_A_MAIS_NAO_ENCONTRADO",
          details: { cardId: cmd.cardId },
        });
      }
      if (card.resolucao != null || card.ibcId != null) {
        throw new AppError({
          message: "Este card já tem origem",
          statusCode: 409,
          code: "IBC_CHEGARAM_A_MAIS_JA_RESOLVIDO",
          details: { cardId: card.id },
        });
      }
      const ocupado = await tx.entradaChegaramAMais.findFirst({
        where: { ibcId: cmd.ibcId },
        select: { id: true },
      });
      if (ocupado) {
        throw new AppError({
          message: "Este container já está em outro card de Chegaram a mais",
          statusCode: 409,
          code: "IBC_CHEGARAM_A_MAIS_IBC_OCUPADO",
          details: { ibcId: cmd.ibcId },
        });
      }
      const baixa = await tx.ibc.updateMany({
        where: { id: cmd.ibcId, motivoBaixa: "VENDA", baixadoEm: null },
        data: { motivoBaixa: null, baixaViagemEm: null },
      });
      if (baixa.count !== 1) {
        throw new AppError({
          message: "Este identificador não é uma abertura nem uma venda",
          statusCode: 422,
          code: "IBC_CHEGARAM_A_MAIS_ORIGEM_INVALIDA",
          details: { ibcId: cmd.ibcId },
        });
      }
      if (cmd.alocacaoAbertaId) {
        await tx.alocacaoIbc.update({
          where: { id: cmd.alocacaoAbertaId },
          data: { encerradaEm: cmd.now },
        });
      }
      const entrada = await abrirEntrada(tx);
      try {
        await tx.ibcSaldoLancamento.create({ data: cmd.credito });
        const claimed = await tx.entradaChegaramAMais.updateMany({
          where: { id: cmd.cardId, resolucao: null, ibcId: null },
          data: {
            resolucao: "VENDA",
            ibcId: cmd.ibcId,
            entradaPatioIbcId: entrada.id,
          },
        });
        if (claimed.count !== 1) {
          throw new AppError({
            message: "Este card já tem origem",
            statusCode: 409,
            code: "IBC_CHEGARAM_A_MAIS_JA_RESOLVIDO",
            details: { cardId: cmd.cardId },
          });
        }
      } catch (err: unknown) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
          throw new AppError({
            message: "Este container já está em outro card de Chegaram a mais",
            statusCode: 409,
            code: "IBC_CHEGARAM_A_MAIS_IBC_OCUPADO",
            details: { ibcId: cmd.ibcId },
          });
        }
        throw err;
      }
      return { entradaPatioIbcId: entrada.id };
    });
  }
}

const ibcParaReabrirSelect = {
  id: true,
  dataLimite: true,
  motivoInaptidao: true,
  custodia: true,
  motivoBaixa: true,
  trocaEntradaId: true,
} satisfies Prisma.IbcSelect;

type IbcParaReabrirRow = Prisma.IbcGetPayload<{ select: typeof ibcParaReabrirSelect }>;

function containerParaReabrir(
  ibc: IbcParaReabrirRow,
  alocacaoIbcId: string | null,
  alocacaoEncerradaId: string | null,
): ContainerParaReabrir {
  return {
    ibcId: ibc.id,
    alocacaoIbcId,
    dataLimite: ibc.dataLimite,
    motivoInaptidao: ibc.motivoInaptidao,
    custodia: ibc.custodia,
    motivoBaixa: ibc.motivoBaixa,
    trocaEntradaId: ibc.trocaEntradaId,
    alocacaoEncerradaId,
  };
}

function entradaDaReabertura(
  entrada: {
    id: string;
    ibcId: string;
    status: "PENDENTE" | "CONCLUIDA";
    origem: "RETORNO" | "TROCA" | "CHEGARAM_A_MAIS";
    abertoEm: Date;
  },
  vinculadasAoCard: ReadonlySet<string>,
): EntradaParaReabrir[] {
  if (entrada.origem === "CHEGARAM_A_MAIS" && !vinculadasAoCard.has(entrada.id)) return [];
  return [{
    id: entrada.id,
    ibcId: entrada.ibcId,
    status: entrada.status,
    origem: entrada.origem,
    abertoEm: entrada.abertoEm,
  }];
}

function uniqueDoCard(err: unknown): boolean {
  if (!(err instanceof Prisma.PrismaClientKnownRequestError) || err.code !== "P2002") return false;
  const alvo = err.meta?.target;
  const texto = Array.isArray(alvo) ? alvo.map(String).join(",") : String(alvo ?? "");
  return texto.includes("EntradaChegaramAMais") || texto === "ibcId";
}

function fotoVaziaParaReabrir(): FotoParaReabrirViagem {
  return {
    marcas: [],
    chegaramAMais: 0,
    linhasChegaramAMais: [],
    entradasChegaramAMais: [],
    stages: [],
    entradas: [],
    inspecoes: [],
    containers: [],
    saldos: [],
    avisoIds: [],
    outbox: [],
  };
}

const ibcNoClienteSelect = {
  identificador: true,
  prefixo: true,
  produto: { select: { universal: true, grupoCodigo: true, corHex: true } },
  alocacoes: {
    where: { encerradaEm: null },
    select: {
      numPed: true,
      carga: { select: { pedidosIbc: { select: { numPed: true, codCli: true } } } },
    },
  },
} satisfies Prisma.IbcSelect;

type IbcNoClienteRow = Prisma.IbcGetPayload<{ select: typeof ibcNoClienteSelect }>;

type PedidoDaCarga = { numPed: string; codCli: string | null; cliente: string };

function textoOuNull(value: string | null | undefined): string | null {
  const texto = value?.trim() ?? "";
  return texto.length > 0 ? texto : null;
}

function codClisUnicos(codClis: readonly string[]): string[] {
  return [...new Set(codClis.flatMap((codCli) => {
    const texto = textoOuNull(codCli);
    return texto ? [texto] : [];
  }))];
}

/**
 * Nome e código vazios no stage saem do pedido da mesma carga (`CargaPedidoIbc`),
 * quando o stage tem `numPed`. Valor já preenchido no stage permanece.
 */
function identificarClienteDoStage(
  stage: { cliente: string | null; codCli: string | null; numPed: string | null },
  pedidos: readonly PedidoDaCarga[],
): { cliente: string | null; codCli: string | null } {
  const cliente = textoOuNull(stage.cliente);
  const codCli = textoOuNull(stage.codCli);
  if (stage.numPed == null || (cliente != null && codCli != null)) {
    return { cliente, codCli };
  }
  const pedido = pedidos.find((item) => item.numPed === stage.numPed);
  return {
    cliente: cliente ?? textoOuNull(pedido?.cliente),
    codCli: codCli ?? textoOuNull(pedido?.codCli),
  };
}

function placaNoCliente(row: IbcNoClienteRow): Omit<IbcNoClienteLido, "codCli"> {
  const universal = row.produto?.universal === true;
  const prefixo = resolveIbcPrefixo(row);
  return {
    identificador: row.identificador,
    universal,
    grupoCodigo: universal ? null : (row.produto?.grupoCodigo ?? null),
    corHex: row.produto?.corHex.toUpperCase() ?? null,
    homologado: prefixo != null && isHomologadoPrefixo(prefixo),
  };
}

function codCliDoPedidoAberto(
  alocacao: IbcNoClienteRow["alocacoes"][number],
  permitidos: ReadonlySet<string>,
): string | null {
  if (alocacao.numPed == null) return null;
  const pedido = alocacao.carga.pedidosIbc.find((item) => item.numPed === alocacao.numPed);
  const codCli = textoOuNull(pedido?.codCli);
  if (!codCli || !permitidos.has(codCli)) return null;
  return codCli;
}
