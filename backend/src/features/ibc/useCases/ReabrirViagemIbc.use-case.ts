import { Role } from "@prisma/client";
import { AppError } from "../../../utils/AppError";
import { assertCanReabrirViagemIbc } from "../permissions/assertCanReabrirViagemIbc";
import {
  AptidaoReaberturaIbc,
  ContainerParaReabrir,
  EfeitoReaberturaIbc,
  EntradaParaReabrir,
  FotoParaReabrirViagem,
  IIbcConciliacaoRepository,
  MarcaConciliacaoSalva,
  SaldoParaReabrir,
} from "../repositories/IbcConciliacaoRepository";
import { IIbcExpedicaoRepository } from "../repositories/IIbcExpedicaoRepository";
import { isDataLimiteDue } from "../utils/ibcDataLimite";
import { loadCargaFotoExpedicao } from "./loadCargaFotoExpedicao";

export type ReabrirViagemIbcResult = {
  codCar: number;
  expedicaoIbcId: string;
};

/**
 * Lançamentos do próprio fechamento nascem na mesma transação, depois de
 * `viagemFechadaEm` ter sido capturado. A folga separa esse instante de um
 * movimento posterior de verdade.
 */
const JANELA_DO_FECHAMENTO_MS = 60_000;

export class ReabrirViagemIbcUseCase {
  constructor(
    private readonly expedicoes: IIbcExpedicaoRepository,
    private readonly conciliacoes: IIbcConciliacaoRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute(input: {
    codCar: number;
    actorRole: Role;
    actorId: string;
  }): Promise<ReabrirViagemIbcResult> {
    assertCanReabrirViagemIbc(input.actorRole);
    const { carga } = await loadCargaFotoExpedicao(this.expedicoes, input.codCar);
    const expedicao = await this.conciliacoes.findPorCarga(carga.id);
    if (!expedicao) {
      throw new AppError({
        message: `Carga ${input.codCar} não tem expedição IBC fechada`,
        statusCode: 409,
        code: "IBC_EXPEDICAO_AUSENTE",
        details: { codCar: input.codCar },
      });
    }
    if (!expedicao.viagemFechadaEm) {
      throw new AppError({
        message: "A viagem não está fechada",
        statusCode: 409,
        code: "IBC_VIAGEM_NAO_FECHADA",
        details: { codCar: input.codCar },
      });
    }
    const foto = await this.conciliacoes.carregarParaReabrir(expedicao.id);
    const fechadaEm = expedicao.viagemFechadaEm;
    const entradasDesteFechamento = entradasAbertasNesteFechamento(foto, fechadaEm);
    if (entradasDesteFechamento.some((entrada) => entrada.status === "CONCLUIDA")) {
      throw new AppError({
        message: "Uma entrada deste fechamento já foi concluída",
        statusCode: 409,
        code: "IBC_REABERTURA_ENTRADA_CONCLUIDA",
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
    const efeitos = efeitosDaReabertura(foto, expedicao.id, input.codCar, this.now());
    const aberturas = idsQueVoltaramEmAbertura(foto, expedicao.id);
    const saldosDeste = saldosDesteFechamento(foto, expedicao.id, fechadaEm, aberturas);
    if (temSaldoPosterior(foto, fechadaEm, saldosDeste)) {
      throw new AppError({
        message: "Há movimento de saldo deste container depois do fechamento",
        statusCode: 409,
        code: "IBC_REABERTURA_SALDO_POSTERIOR",
        details: { codCar: input.codCar },
      });
    }
    await this.conciliacoes.reabrirViagem({
      expedicaoId: expedicao.id,
      codCar: carga.codCar,
      entradaIds: entradasDesteFechamento.map((entrada) => entrada.id),
      efeitos,
      stageIds: foto.stages.map((stage) => stage.id),
      saldoIds: saldosDeste.map((saldo) => saldo.id),
      avisoIds: foto.avisoIds,
      outboxIds: foto.outbox.filter((evento) => evento.publishedAt == null).map((evento) => evento.id),
    });
    return { codCar: carga.codCar, expedicaoIbcId: expedicao.id };
  }
}

function entradasAbertasNesteFechamento(foto: FotoParaReabrirViagem, fechadaEm: Date): EntradaParaReabrir[] {
  const esperadas = entradasEsperadas(foto);
  return foto.entradas.filter((entrada) => (
    esperadas.some((esperada) => (
      esperada.ibcId === entrada.ibcId
      && esperada.origem === entrada.origem
      && entrada.abertoEm.getTime() >= fechadaEm.getTime()
    ))
  ));
}

function entradasEsperadas(foto: FotoParaReabrirViagem): Array<{ ibcId: string; origem: "RETORNO" | "TROCA" }> {
  const esperadas: Array<{ ibcId: string; origem: "RETORNO" | "TROCA" }> = [];
  for (const marca of foto.marcas) {
    if (marca.destino === "RETORNOU") {
      esperadas.push({ ibcId: containerDaMarca(foto, marca).ibcId, origem: "RETORNO" });
    }
    if (marca.destino === "TROCA" && marca.classificacaoTroca === "REALIZADA" && marca.ibcVoltouId) {
      esperadas.push({ ibcId: marca.ibcVoltouId, origem: "RETORNO" });
    }
    if (marca.destino === "TROCA" && !marca.classificacaoTroca && marca.ibcEntradaId) {
      esperadas.push({ ibcId: marca.ibcEntradaId, origem: "TROCA" });
    }
  }
  for (const linha of foto.linhasChegaramAMais) {
    if (linha.ibcId) esperadas.push({ ibcId: linha.ibcId, origem: "RETORNO" });
  }
  return esperadas;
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
      efeitos.push(efeitoClienteAbertura(voltou, now));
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
      efeitos.push(efeitoClienteVenda(chegou, now));
      continue;
    }
    efeitos.push(efeitoClienteAbertura(chegou, now));
  }
  return efeitos;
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
): SaldoParaReabrir[] {
  const proprios = foto.saldos.filter((row) => (
    row.expedicaoIbcId === expedicaoId
    && (row.tipo === "DIVIDA" || row.tipo === "CREDITO_CONTAINER")
  ));
  const ancora = proprios.reduce<number | null>((maior, row) => {
    const time = row.createdAt.getTime();
    return maior == null || time > maior ? time : maior;
  }, null);
  const limite = (ancora ?? fechadaEm.getTime()) + JANELA_DO_FECHAMENTO_MS;
  const creditos: SaldoParaReabrir[] = [];
  for (const ibcId of aberturas) {
    const candidato = foto.saldos
      .filter((row) => (
        row.tipo === "CREDITO_RETORNO"
        && row.ibcId === ibcId
        && row.createdAt.getTime() >= fechadaEm.getTime()
        && row.createdAt.getTime() <= limite
      ))
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())[0];
    if (candidato) creditos.push(candidato);
  }
  return [...proprios, ...creditos];
}

function temSaldoPosterior(
  foto: FotoParaReabrirViagem,
  fechadaEm: Date,
  desteFechamento: readonly SaldoParaReabrir[],
): boolean {
  const ids = new Set(desteFechamento.map((row) => row.id));
  const afetados = new Set(desteFechamento.flatMap((row) => (row.ibcId ? [row.ibcId] : [])));
  return foto.saldos.some((row) => (
    row.ibcId != null
    && afetados.has(row.ibcId)
    && !ids.has(row.id)
    && row.createdAt.getTime() > fechadaEm.getTime()
  ));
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

function efeitoClienteAbertura(container: ContainerParaReabrir, now: Date): EfeitoReaberturaIbc {
  return {
    ibcId: container.ibcId,
    alocacaoIbcId: container.alocacaoEncerradaId,
    custodia: "CLIENTE",
    aptidao: aptidaoAptoOuDataLimite(container, now),
    motivoBaixa: null,
    atualizarBaixa: false,
    limparPrazo: false,
    limparTrocaEntrada: false,
    reabrirAlocacao: container.alocacaoEncerradaId != null,
  };
}

function efeitoClienteVenda(container: ContainerParaReabrir, now: Date): EfeitoReaberturaIbc {
  return {
    ibcId: container.ibcId,
    alocacaoIbcId: null,
    custodia: "CLIENTE",
    aptidao: aptidaoAptoOuDataLimite(container, now),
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
      message: "Container da marca não encontrado para reabrir a viagem",
      statusCode: 404,
      code: "IBC_NOT_FOUND",
      details: { alocacaoIbcId: marca.alocacaoIbcId },
    });
  }
  return container;
}

function containerPorIbc(foto: FotoParaReabrirViagem, ibcId: string): ContainerParaReabrir {
  const container = foto.containers.find((item) => item.ibcId === ibcId);
  if (!container) {
    throw new AppError({
      message: "Container não encontrado para reabrir a viagem",
      statusCode: 404,
      code: "IBC_NOT_FOUND",
      details: { ibcId },
    });
  }
  return container;
}
