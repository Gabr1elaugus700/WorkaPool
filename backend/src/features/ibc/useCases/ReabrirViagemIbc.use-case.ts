import { Role } from "@prisma/client";
import { AppError } from "../../../utils/AppError";
import { assertCanReabrirViagemIbc } from "../permissions/assertCanReabrirViagemIbc";
import {
  AptidaoReaberturaIbc,
  ContainerParaReabrir,
  EfeitoReaberturaIbc,
  FotoParaReabrirViagem,
  IIbcConciliacaoRepository,
  MarcaConciliacaoSalva,
  SaldoParaReabrir,
} from "../repositories/IbcConciliacaoRepository";
import { IIbcExpedicaoRepository } from "../repositories/IIbcExpedicaoRepository";
import { entradasDesteFechamento } from "../services/entradasDesteFechamento";
import { isDataLimiteDue } from "../utils/ibcDataLimite";
import { loadCargaFotoExpedicao } from "./loadCargaFotoExpedicao";

export type ReabrirViagemIbcResult = {
  codCar: number;
  expedicaoIbcId: string;
};

export class ReabrirViagemIbcUseCase {
  constructor(
    private readonly expedicoes: IIbcExpedicaoRepository,
    private readonly conciliacoes: IIbcConciliacaoRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute(input: {
    codCar: number;
    actorRole: Role;
  }): Promise<ReabrirViagemIbcResult> {
    assertCanReabrirViagemIbc(input.actorRole);
    const { carga } = await loadCargaFotoExpedicao(this.expedicoes, input.codCar);
    const expedicao = await this.conciliacoes.findPorCarga(carga.id);
    if (!expedicao?.viagemFechadaEm) {
      throw new AppError({
        message: "A viagem não está fechada",
        statusCode: 409,
        code: "IBC_VIAGEM_NAO_FECHADA",
        details: { codCar: input.codCar },
      });
    }
    const foto = await this.conciliacoes.carregarParaReabrir(expedicao.id);
    const fechadaEm = expedicao.viagemFechadaEm;
    const entradasDesteFechamentoLista = entradasDesteFechamento(foto, fechadaEm);
    if (entradasDesteFechamentoLista.some((entrada) => entrada.status === "CONCLUIDA")) {
      throw new AppError({
        message: "Uma entrada deste fechamento já foi concluída",
        statusCode: 409,
        code: "IBC_REABERTURA_ENTRADA_CONCLUIDA",
        details: { codCar: input.codCar },
      });
    }
    const entradasDesteFechamentoIds = new Set(entradasDesteFechamentoLista.map((entrada) => entrada.id));
    if (foto.inspecoes.some((inspecao) => entradasDesteFechamentoIds.has(inspecao.entradaPatioId))) {
      throw new AppError({
        message: "Uma inspeção deste fechamento ainda não foi cancelada",
        statusCode: 409,
        code: "IBC_REABERTURA_INSPECAO_NAO_CANCELADA",
        details: { codCar: input.codCar },
      });
    }
    if (foto.stages.some((stage) => stage.ibcCadastradoId != null)) {
      throw new AppError({
        message: "Um stage de troca desta viagem já foi cadastrado",
        statusCode: 409,
        code: "IBC_REABERTURA_STAGE_CADASTRADO",
        details: { codCar: input.codCar },
      });
    }
    if (foto.entradasChegaramAMais.some((card) => card.resolucao === "CADASTRO_NOVO")) {
      throw new AppError({
        message: "Um Chegaram a mais desta viagem já foi cadastrado como IBC novo",
        statusCode: 409,
        code: "IBC_REABERTURA_CHEGARAM_A_MAIS_CADASTRADO",
        details: { codCar: input.codCar },
      });
    }
    const efeitos = efeitosDaReabertura(foto, expedicao.id, input.codCar, this.now());
    const aberturas = idsQueVoltaramEmAbertura(foto, expedicao.id);
    const pontos = pontosEmEntrada(foto);
    const saldosDeste = saldosDesteFechamento(foto, expedicao.id, fechadaEm, aberturas, pontos);
    if (temSaldoPosterior(foto, fechadaEm, saldosDeste, aberturas, pontos)) {
      throw new AppError({
        message: "Há movimento de saldo deste container depois do fechamento",
        statusCode: 409,
        code: "IBC_REABERTURA_SALDO_POSTERIOR",
        details: { codCar: input.codCar },
      });
    }
    await this.conciliacoes.reabrirViagem({
      expedicaoId: expedicao.id,
      entradaIds: entradasDesteFechamentoLista.map((entrada) => entrada.id),
      efeitos,
      stageIds: foto.stages.map((stage) => stage.id),
      entradaChegaramAMaisIds: [
        ...foto.entradasChegaramAMais.filter((card) => card.resolucao == null).map((card) => card.id),
        ...pontos.map((card) => card.id),
      ],
      saldoIds: saldosDeste.map((saldo) => saldo.id),
      avisoIds: foto.avisoIds,
      outboxIds: foto.outbox.filter((evento) => evento.publishedAt == null).map((evento) => evento.id),
    });
    return { codCar: carga.codCar, expedicaoIbcId: expedicao.id };
  }
}

function efeitosDaReabertura(
  foto: FotoParaReabrirViagem,
  expedicaoId: string,
  codCar: number,
  now: Date,
): EfeitoReaberturaIbc[] {
  const efeitos: EfeitoReaberturaIbc[] = [];
  for (const marca of foto.marcas) {
    const saiu = containerDaMarca(foto, marca);
    if (marca.destino === "RETORNOU") {
      exigirCustodia(saiu, "ENTRADA", codCar);
      efeitos.push(efeitoEmViagem(saiu, now, {
        reabrirAlocacao: true,
        limparPrazo: false,
        limparTrocaEntrada: false,
        atualizarBaixa: false,
        ajustarAptidao: true,
      }));
      continue;
    }
    if (marca.destino === "FICOU") {
      exigirCustodia(saiu, "CLIENTE", codCar);
      efeitos.push(efeitoEmViagem(saiu, now, {
        reabrirAlocacao: false,
        limparPrazo: marca.modalidade === "EMPRESTIMO",
        limparTrocaEntrada: false,
        atualizarBaixa: true,
        motivoBaixa: null,
        ajustarAptidao: false,
      }));
      continue;
    }
    if (marca.destino !== "TROCA") continue;
    exigirCustodia(saiu, "CLIENTE", codCar);
    const link = linkDaTroca(marca);
    efeitos.push(efeitoEmViagem(saiu, now, {
      reabrirAlocacao: false,
      limparPrazo: true,
      limparTrocaEntrada: link != null && saiu.trocaEntradaId === link,
      atualizarBaixa: true,
      motivoBaixa: null,
      ajustarAptidao: false,
    }));
    if (marca.classificacaoTroca === "REALIZADA" && marca.ibcVoltouId) {
      const voltou = containerPorIbc(foto, marca.ibcVoltouId);
      exigirCustodia(voltou, "ENTRADA", codCar);
      efeitos.push(efeitoClienteAbertura(voltou));
    }
    if (!marca.classificacaoTroca && marca.ibcEntradaId) {
      const entrou = containerPorIbc(foto, marca.ibcEntradaId);
      exigirCustodia(entrou, "ENTRADA", codCar);
      efeitos.push(efeitoPatio(entrou, now));
    }
  }
  for (const linha of foto.linhasChegaramAMais) {
    if (!linha.ibcId) continue;
    const chegou = containerPorIbc(foto, linha.ibcId);
    exigirCustodia(chegou, "ENTRADA", codCar);
    if (eraVendaNesteFechamento(foto, expedicaoId, linha.ibcId)) {
      efeitos.push(efeitoClienteVenda(chegou));
      continue;
    }
    efeitos.push(efeitoClienteAbertura(chegou));
  }
  for (const card of foto.entradasChegaramAMais) {
    if ((card.resolucao !== "ABERTURA" && card.resolucao !== "VENDA") || !card.ibcId) continue;
    const container = containerPorIbc(foto, card.ibcId);
    if (container.custodia !== "ENTRADA") {
      if (card.entradaPatioIbcId) exigirCustodia(container, "ENTRADA", codCar);
      continue;
    }
    efeitos.push(card.resolucao === "VENDA" ? efeitoClienteVenda(container) : efeitoClienteAbertura(container));
  }
  return efeitos;
}

type CardDoPonto = FotoParaReabrirViagem["entradasChegaramAMais"][number];

function pontosEmEntrada(foto: FotoParaReabrirViagem): CardDoPonto[] {
  return foto.entradasChegaramAMais.filter((card) => {
    if ((card.resolucao !== "ABERTURA" && card.resolucao !== "VENDA") || !card.ibcId) return false;
    const container = foto.containers.find((item) => item.ibcId === card.ibcId);
    return container?.custodia === "ENTRADA";
  });
}

function idsQueVoltaramEmAbertura(foto: FotoParaReabrirViagem, expedicaoId: string): Set<string> {
  const ids = new Set<string>();
  for (const marca of foto.marcas) {
    if (marca.destino === "TROCA" && marca.classificacaoTroca === "REALIZADA" && marca.ibcVoltouId) {
      ids.add(marca.ibcVoltouId);
    }
  }
  for (const linha of foto.linhasChegaramAMais) {
    if (!linha.ibcId || eraVendaNesteFechamento(foto, expedicaoId, linha.ibcId)) continue;
    ids.add(linha.ibcId);
  }
  return ids;
}

function saldosDesteFechamento(
  foto: FotoParaReabrirViagem,
  expedicaoId: string,
  fechadaEm: Date,
  aberturas: ReadonlySet<string>,
  pontos: readonly CardDoPonto[],
): SaldoParaReabrir[] {
  const creditoPreservado = ibcsComCreditoNoCard(foto);
  const proprios = foto.saldos.filter((row) => {
    if (row.expedicaoIbcId !== expedicaoId) return false;
    if (row.tipo === "DIVIDA") return true;
    if (row.tipo !== "CREDITO_CONTAINER") return false;
    return row.ibcId == null || !creditoPreservado.has(row.ibcId);
  });
  const instante = fechadaEm.getTime();
  const creditos = foto.saldos.filter((row) => (
    row.tipo === "CREDITO_RETORNO"
    && row.ibcId != null
    && aberturas.has(row.ibcId)
    && row.createdAt.getTime() === instante
  ));
  return [...proprios, ...creditos, ...creditosRetornoDoPonto(foto, fechadaEm, pontos)];
}

function creditosRetornoDoPonto(
  foto: FotoParaReabrirViagem,
  fechadaEm: Date,
  pontos: readonly CardDoPonto[],
): SaldoParaReabrir[] {
  const linhas: SaldoParaReabrir[] = [];
  for (const card of pontos) {
    if (card.resolucao !== "ABERTURA" || !card.ibcId) continue;
    const posteriores = foto.saldos.filter((row) => (
      row.tipo === "CREDITO_RETORNO"
      && row.ibcId === card.ibcId
      && row.createdAt.getTime() > fechadaEm.getTime()
    ));
    if (posteriores.length === 1) linhas.push(posteriores[0]!);
  }
  return linhas;
}

function temSaldoPosterior(
  foto: FotoParaReabrirViagem,
  fechadaEm: Date,
  desteFechamento: readonly SaldoParaReabrir[],
  aberturas: ReadonlySet<string>,
  pontos: readonly CardDoPonto[],
): boolean {
  const ids = new Set(desteFechamento.map((row) => row.id));
  const afetados = new Set<string>(aberturas);
  for (const card of pontos) {
    if (card.ibcId) afetados.add(card.ibcId);
  }
  for (const row of desteFechamento) {
    if (row.ibcId) afetados.add(row.ibcId);
  }
  return foto.saldos.some((row) => (
    row.ibcId != null
    && afetados.has(row.ibcId)
    && !ids.has(row.id)
    && row.createdAt.getTime() > fechadaEm.getTime()
  ));
}

function ibcsComCreditoNoCard(foto: FotoParaReabrirViagem): Set<string> {
  const emEntrada = new Set(pontosEmEntrada(foto).flatMap((card) => (card.ibcId ? [card.ibcId] : [])));
  const ids = new Set<string>();
  for (const card of foto.entradasChegaramAMais) {
    if (card.resolucao != null && card.ibcId && !emEntrada.has(card.ibcId)) ids.add(card.ibcId);
  }
  return ids;
}

function eraVendaNesteFechamento(foto: FotoParaReabrirViagem, expedicaoId: string, ibcId: string): boolean {
  return foto.saldos.some((row) => (
    row.tipo === "CREDITO_CONTAINER"
    && row.expedicaoIbcId === expedicaoId
    && row.ibcId === ibcId
  ));
}

function linkDaTroca(marca: MarcaConciliacaoSalva): string | null {
  if (marca.classificacaoTroca === "REALIZADA") return marca.ibcVoltouId ?? null;
  if (!marca.classificacaoTroca) return marca.ibcEntradaId;
  return null;
}

function efeitoEmViagem(
  container: ContainerParaReabrir,
  now: Date,
  opts: {
    reabrirAlocacao: boolean;
    limparPrazo: boolean;
    limparTrocaEntrada: boolean;
    atualizarBaixa: boolean;
    motivoBaixa?: "VENDA" | null;
    ajustarAptidao: boolean;
  },
): EfeitoReaberturaIbc {
  return {
    ibcId: container.ibcId,
    alocacaoIbcId: opts.reabrirAlocacao || opts.limparPrazo ? container.alocacaoIbcId : null,
    custodia: "EM_VIAGEM",
    aptidao: opts.ajustarAptidao ? aptidaoAptoOuDataLimite(container, now) : null,
    motivoBaixa: opts.motivoBaixa ?? null,
    atualizarBaixa: opts.atualizarBaixa,
    limparPrazo: opts.limparPrazo,
    limparTrocaEntrada: opts.limparTrocaEntrada,
    reabrirAlocacao: opts.reabrirAlocacao,
  };
}

function efeitoClienteAbertura(container: ContainerParaReabrir): EfeitoReaberturaIbc {
  return {
    ibcId: container.ibcId,
    alocacaoIbcId: container.alocacaoEncerradaId,
    custodia: "CLIENTE",
    aptidao: null,
    motivoBaixa: null,
    atualizarBaixa: false,
    limparPrazo: false,
    limparTrocaEntrada: false,
    reabrirAlocacao: container.alocacaoEncerradaId != null,
  };
}

function efeitoClienteVenda(container: ContainerParaReabrir): EfeitoReaberturaIbc {
  return {
    ibcId: container.ibcId,
    alocacaoIbcId: null,
    custodia: "CLIENTE",
    aptidao: null,
    motivoBaixa: "VENDA",
    atualizarBaixa: true,
    limparPrazo: false,
    limparTrocaEntrada: false,
    reabrirAlocacao: false,
  };
}

function efeitoPatio(container: ContainerParaReabrir, now: Date): EfeitoReaberturaIbc {
  return {
    ibcId: container.ibcId,
    alocacaoIbcId: null,
    custodia: "PATIO",
    aptidao: aptidaoDePatio(container, now),
    motivoBaixa: null,
    atualizarBaixa: false,
    limparPrazo: false,
    limparTrocaEntrada: false,
    reabrirAlocacao: false,
  };
}

function aptidaoAptoOuDataLimite(container: ContainerParaReabrir, now: Date): AptidaoReaberturaIbc {
  if (dataLimiteVigente(container, now)) {
    return { aptidao: "INAPTO", motivoInaptidao: "DATA_LIMITE" };
  }
  return { aptidao: "APTO", motivoInaptidao: null };
}

function aptidaoDePatio(container: ContainerParaReabrir, now: Date): AptidaoReaberturaIbc {
  if (dataLimiteVigente(container, now)) {
    return { aptidao: "INAPTO", motivoInaptidao: "DATA_LIMITE" };
  }
  return { aptidao: "INAPTO", motivoInaptidao: "AGUARDANDO_INSPECAO" };
}

function dataLimiteVigente(container: ContainerParaReabrir, now: Date): boolean {
  const vencida = container.dataLimite != null && isDataLimiteDue(container.dataLimite, now);
  return container.motivoInaptidao === "DATA_LIMITE" || vencida;
}

function exigirCustodia(
  container: ContainerParaReabrir,
  esperada: "ENTRADA" | "CLIENTE",
  codCar: number,
): void {
  if (container.custodia === esperada) return;
  throw new AppError({
    message: "A custódia não confere com o fechamento",
    statusCode: 409,
    code: "IBC_REABERTURA_ESTADO_DIVERGENTE",
    details: { codCar, ibcId: container.ibcId },
  });
}

function containerDaMarca(foto: FotoParaReabrirViagem, marca: MarcaConciliacaoSalva): ContainerParaReabrir {
  const container = foto.containers.find((item) => item.alocacaoIbcId === marca.alocacaoIbcId);
  if (!container) {
    throw new AppError({
      message: "A custódia não confere com o fechamento",
      statusCode: 409,
      code: "IBC_REABERTURA_ESTADO_DIVERGENTE",
      details: { alocacaoIbcId: marca.alocacaoIbcId },
    });
  }
  return container;
}

function containerPorIbc(foto: FotoParaReabrirViagem, ibcId: string): ContainerParaReabrir {
  const container = foto.containers.find((item) => item.ibcId === ibcId);
  if (!container) {
    throw new AppError({
      message: "A custódia não confere com o fechamento",
      statusCode: 409,
      code: "IBC_REABERTURA_ESTADO_DIVERGENTE",
      details: { ibcId },
    });
  }
  return container;
}
