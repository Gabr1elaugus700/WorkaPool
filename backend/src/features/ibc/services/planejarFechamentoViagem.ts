import { AppError } from "../../../utils/AppError";
import { MarcaConciliacaoSalva } from "../repositories/IbcConciliacaoRepository";
import { conciliacaoViagem, ModalidadeConciliacaoIbc } from "../services/conciliacaoViagem";
import { AlocacaoIbcRecord, CargaPedidoIbcSnapshot } from "../types/IbcExpedicao.types";
import { pedidosNaSomaDaCarga } from "./pedidosNaSomaDaCarga";

export type EntradaNoFechamento = {
  ibcId: string;
  origem: "RETORNO" | "TROCA";
  aceitarCustodiaCliente?: boolean;
};

export type EfeitoFechamentoIbc = {
  ibcId: string;
  alocacaoIbcId: string;
  custodia: "CLIENTE" | null;
  motivoBaixa: "VENDA" | "TROCA" | null;
  trocaEntradaId: string | null;
  encerrarAlocacao: boolean;
  emprestimoIniciadoEm: Date | null;
  emprestimoVenceEm: Date | null;
};

export type FicouNaViagem = {
  ibcId: string;
  identificador: string;
  modalidade: ModalidadeConciliacaoIbc;
  codCli: string | null;
  cliente: string;
  numPed: string;
};

export type TrocaStageNoFechamento = {
  alocacaoIbcId: string | null;
  ibcId: string | null;
  numPed: string | null;
  codCli: string | null;
  cliente: string | null;
  identificadorFicou: string | null;
  origem: "TROCA" | "CHEGARAM_A_MAIS";
};

export type DividaAbertaNoCiclo = {
  expedicaoIbcId: string;
  codRep: number | null;
  codCli: string | null;
  cliente: string | null;
  numPed: string | null;
  identificador: string | null;
  codCar: number | null;
};

export type IbcNoCiclo = {
  id: string;
  identificador: string;
  custodia: "PATIO" | "EM_VIAGEM" | "ENTRADA" | "CLIENTE";
  motivoBaixa: "VENDA" | "TROCA" | null;
  alocacaoAbertaId: string | null;
  dividaAberta: DividaAbertaNoCiclo | null;
  codRepSaida: number | null;
  codCliSaida: string | null;
  clienteSaida: string | null;
  numPedSaida: string | null;
};

export type LinhaChegaramAMais = {
  ibcId: string | null;
  semIdentificador: boolean;
};

export type CreditoRetornoNoFechamento = {
  tipo: "CREDITO_RETORNO";
  quantidade: -1;
  codRep: number | null;
  codCli: string | null;
  cliente: string | null;
  numPed: string | null;
  ibcId: string;
  identificador: string | null;
  expedicaoIbcId: string;
  codCar: number | null;
  motivo: null;
};

export type AbatimentoNoFechamento = {
  ibcId: string;
  alocacaoId: string | null;
  limparMotivoBaixa: boolean;
  creditoRetorno: CreditoRetornoNoFechamento | null;
};

export type CreditoContainerNoFechamento = {
  tipo: "CREDITO_CONTAINER";
  quantidade: 1;
  codRep: number | null;
  codCli: string | null;
  cliente: string | null;
  numPed: string | null;
  ibcId: string;
  identificador: string | null;
  expedicaoIbcId: string;
  codCar: number;
  motivo: string;
};

export type PlanoFechamentoViagem = {
  entradas: EntradaNoFechamento[];
  efeitos: EfeitoFechamentoIbc[];
  ficaram: FicouNaViagem[];
  stages: TrocaStageNoFechamento[];
  abatimentos: AbatimentoNoFechamento[];
  creditosContainer: CreditoContainerNoFechamento[];
};

function falha(statusCode: number, code: string, message: string, details?: unknown): never {
  throw new AppError({ statusCode, code, message, details });
}

function creditoDaDivida(divida: DividaAbertaNoCiclo, ibcId: string): CreditoRetornoNoFechamento {
  return {
    tipo: "CREDITO_RETORNO",
    quantidade: -1,
    codRep: divida.codRep,
    codCli: divida.codCli,
    cliente: divida.cliente,
    numPed: divida.numPed,
    ibcId,
    identificador: divida.identificador,
    expedicaoIbcId: divida.expedicaoIbcId,
    codCar: divida.codCar,
    motivo: null,
  };
}

export function planejarFechamentoViagem(input: {
  now: Date;
  alocacoes: AlocacaoIbcRecord[];
  pedidos: CargaPedidoIbcSnapshot[];
  marcas: MarcaConciliacaoSalva[];
  confirmacoes?: readonly string[];
  ibcsNoCiclo?: readonly IbcNoCiclo[];
  chegaramAMais?: readonly LinhaChegaramAMais[];
  expedicaoIbcId?: string;
  codCar?: number;
}): PlanoFechamentoViagem {
  const elegiveis = new Map(pedidosNaSomaDaCarga(input.pedidos).map((pedido) => [pedido.numPed, pedido]));
  const marcas = new Map(input.marcas.map((marca) => [marca.alocacaoIbcId, marca]));
  const confirmados = new Set(input.confirmacoes ?? []);
  const ibcs = new Map((input.ibcsNoCiclo ?? []).map((ibc) => [ibc.id, ibc]));
  const pendentes = input.alocacoes
    .filter((alocacao) => !marcas.has(alocacao.id))
    .map((alocacao) => alocacao.identificador);
  if (pendentes.length > 0) {
    falha(409, "IBC_VIAGEM_INCOMPLETA", "Todos os IBCs da viagem precisam de destino", { pendentes });
  }

  const apontados = new Map<string, number>();
  const entradas: EntradaNoFechamento[] = [];
  const efeitos: EfeitoFechamentoIbc[] = [];
  const ficaram: FicouNaViagem[] = [];
  const stages: TrocaStageNoFechamento[] = [];
  const abatimentos: AbatimentoNoFechamento[] = [];
  const creditosContainer: CreditoContainerNoFechamento[] = [];
  const usados = new Set<string>();

  const reservar = (ibcId: string) => {
    if (usados.has(ibcId)) {
      falha(422, "IBC_CICLO_IBC_REPETIDO", "Este container já foi usado neste fechamento", { ibcId });
    }
    usados.add(ibcId);
  };

  const exigirNoCiclo = (ibcId: string): IbcNoCiclo => {
    const ibc = ibcs.get(ibcId);
    if (!ibc) falha(422, "IBC_TROCA_VOLTOU_INVALIDO", "O container informado não entra neste ciclo", { ibcId });
    return ibc;
  };

  const aberturaDoCliente = (ibc: IbcNoCiclo) => {
    if (ibc.custodia !== "CLIENTE" || ibc.motivoBaixa != null) {
      falha(422, "IBC_TROCA_VOLTOU_INVALIDO", "A troca identificada exige um container em aberto no cliente", {
        ibcId: ibc.id,
        identificador: ibc.identificador,
      });
    }
  };

  for (const alocacao of input.alocacoes) {
    const marca = marcas.get(alocacao.id);
    if (!marca) continue;
    if (marca.destino === "RETORNOU") {
      entradas.push({ ibcId: alocacao.ibcId, origem: "RETORNO" });
      efeitos.push({
        ibcId: alocacao.ibcId,
        alocacaoIbcId: alocacao.id,
        custodia: null,
        motivoBaixa: null,
        trocaEntradaId: null,
        encerrarAlocacao: true,
        emprestimoIniciadoEm: null,
        emprestimoVenceEm: null,
      });
      continue;
    }

    const pedido = marca.numPed == null ? undefined : elegiveis.get(marca.numPed);
    const modalidade = pedido
      ? conciliacaoViagem.sugerirModalidade(pedido.quantidadeEsperadaVenda, pedido.quantidadeEsperadaEmprestimo)
      : null;
    if (!pedido || !modalidade) {
      falha(422, "IBC_CONCILIACAO_PEDIDO", "Ficou e troca exigem um pedido elegível da carga", {
        alocacaoIbcId: alocacao.id,
        numPed: marca.numPed,
      });
    }

    if (marca.destino === "TROCA" && modalidade === "VENDA" && marca.classificacaoTroca !== "SEM_IDENTIFICADOR") {
      falha(422, "IBC_INCLUSO_SEM_TROCA", "Pedido de embalagem inclusa não aceita troca", {
        alocacaoIbcId: alocacao.id,
        numPed: pedido.numPed,
      });
    }

    if (marca.destino === "TROCA" && !marca.classificacaoTroca && marca.ibcEntradaId) {
      entradas.push({ ibcId: marca.ibcEntradaId, origem: "TROCA" });
      const emprestimo = modalidade === "EMPRESTIMO";
      efeitos.push({
        ibcId: alocacao.ibcId,
        alocacaoIbcId: alocacao.id,
        custodia: "CLIENTE",
        motivoBaixa: emprestimo ? null : "VENDA",
        trocaEntradaId: marca.ibcEntradaId,
        encerrarAlocacao: false,
        emprestimoIniciadoEm: emprestimo ? input.now : null,
        emprestimoVenceEm: emprestimo ? conciliacaoViagem.vencimento(input.now) : null,
      });
      ficaram.push({
        ibcId: alocacao.ibcId,
        identificador: alocacao.identificador,
        modalidade,
        codCli: pedido.codCli,
        cliente: pedido.cliente,
        numPed: pedido.numPed,
      });
      apontados.set(pedido.numPed, (apontados.get(pedido.numPed) ?? 0) + 1);
      continue;
    }

    if (marca.destino === "TROCA" && !marca.classificacaoTroca) {
      falha(422, "IBC_TROCA_SEM_CLASSIFICACAO", "Classifique a troca antes de fechar a viagem", {
        alocacaoIbcId: alocacao.id,
      });
    }

    if (marca.destino === "TROCA" && marca.classificacaoTroca) {
      const retornoNovo = modalidade === "VENDA" && marca.classificacaoTroca === "SEM_IDENTIFICADOR";
      const vence = retornoNovo ? null : conciliacaoViagem.vencimento(input.now);
      let trocaEntradaId: string | null = null;
      if (marca.classificacaoTroca === "REALIZADA") {
        if (!marca.ibcVoltouId || marca.ibcVoltouId === alocacao.ibcId) {
          falha(422, "IBC_TROCA_E_RETORNO", "O identificador desta linha é Retornou no caminhão", {
            alocacaoIbcId: alocacao.id,
            identificador: alocacao.identificador,
          });
        }
        const voltou = exigirNoCiclo(marca.ibcVoltouId);
        aberturaDoCliente(voltou);
        reservar(voltou.id);
        trocaEntradaId = voltou.id;
        entradas.push({ ibcId: voltou.id, origem: "RETORNO", aceitarCustodiaCliente: true });
        abatimentos.push({
          ibcId: voltou.id,
          alocacaoId: voltou.alocacaoAbertaId,
          limparMotivoBaixa: false,
          creditoRetorno: voltou.dividaAberta ? creditoDaDivida(voltou.dividaAberta, voltou.id) : null,
        });
      } else if (marca.classificacaoTroca === "SEM_IDENTIFICADOR") {
        stages.push({
          alocacaoIbcId: alocacao.id,
          ibcId: alocacao.ibcId,
          numPed: pedido.numPed,
          codCli: pedido.codCli,
          cliente: pedido.cliente,
          identificadorFicou: alocacao.identificador,
          origem: "TROCA",
        });
      }
      efeitos.push({
        ibcId: alocacao.ibcId,
        alocacaoIbcId: alocacao.id,
        custodia: "CLIENTE",
        motivoBaixa: retornoNovo ? "VENDA" : null,
        trocaEntradaId,
        encerrarAlocacao: false,
        emprestimoIniciadoEm: retornoNovo ? null : input.now,
        emprestimoVenceEm: vence,
      });
      ficaram.push({
        ibcId: alocacao.ibcId,
        identificador: alocacao.identificador,
        modalidade: retornoNovo ? "VENDA" : "EMPRESTIMO",
        codCli: pedido.codCli,
        cliente: pedido.cliente,
        numPed: pedido.numPed,
      });
      apontados.set(pedido.numPed, (apontados.get(pedido.numPed) ?? 0) + 1);
      continue;
    }

    const emprestimo = modalidade === "EMPRESTIMO";
    efeitos.push({
      ibcId: alocacao.ibcId,
      alocacaoIbcId: alocacao.id,
      custodia: "CLIENTE",
      motivoBaixa: emprestimo ? null : "VENDA",
      trocaEntradaId: null,
      encerrarAlocacao: false,
      emprestimoIniciadoEm: emprestimo ? input.now : null,
      emprestimoVenceEm: emprestimo ? conciliacaoViagem.vencimento(input.now) : null,
    });
    ficaram.push({
      ibcId: alocacao.ibcId,
      identificador: alocacao.identificador,
      modalidade,
      codCli: pedido.codCli,
      cliente: pedido.cliente,
      numPed: pedido.numPed,
    });
    apontados.set(pedido.numPed, (apontados.get(pedido.numPed) ?? 0) + 1);
  }

  const expedicaoIbcId = input.expedicaoIbcId ?? "";
  const codCar = input.codCar ?? 0;
  for (const linha of input.chegaramAMais ?? []) {
    if (linha.semIdentificador || !linha.ibcId) {
      stages.push({
        alocacaoIbcId: null,
        ibcId: null,
        numPed: null,
        codCli: null,
        cliente: null,
        identificadorFicou: null,
        origem: "CHEGARAM_A_MAIS",
      });
      continue;
    }
    const ibc = exigirNoCiclo(linha.ibcId);
    reservar(ibc.id);
    const abertura = ibc.custodia === "CLIENTE" && ibc.motivoBaixa == null;
    const venda = ibc.motivoBaixa === "VENDA";
    if (!abertura && !venda) {
      falha(422, "IBC_CHEGARAM_A_MAIS_INVALIDO", "Chegaram a mais identificado precisa ser uma abertura ou uma venda", {
        ibcId: ibc.id,
        identificador: ibc.identificador,
      });
    }
    entradas.push({ ibcId: ibc.id, origem: "RETORNO", aceitarCustodiaCliente: true });
    if (abertura) {
      abatimentos.push({
        ibcId: ibc.id,
        alocacaoId: ibc.alocacaoAbertaId,
        limparMotivoBaixa: false,
        creditoRetorno: ibc.dividaAberta ? creditoDaDivida(ibc.dividaAberta, ibc.id) : null,
      });
      continue;
    }
    abatimentos.push({
      ibcId: ibc.id,
      alocacaoId: ibc.alocacaoAbertaId,
      limparMotivoBaixa: true,
      creditoRetorno: null,
    });
    creditosContainer.push({
      tipo: "CREDITO_CONTAINER",
      quantidade: 1,
      codRep: ibc.codRepSaida,
      codCli: ibc.codCliSaida,
      cliente: ibc.clienteSaida,
      numPed: ibc.numPedSaida,
      ibcId: ibc.id,
      identificador: ibc.identificador,
      expedicaoIbcId,
      codCar,
      motivo: "Crédito de container",
    });
  }

  const divergencias = [...elegiveis.values()].flatMap((pedido) => {
    const quantidadeApontada = apontados.get(pedido.numPed) ?? 0;
    if (quantidadeApontada === pedido.quantidadeEsperadaTotal || confirmados.has(pedido.numPed)) return [];
    return [{
      numPed: pedido.numPed,
      quantidadeEsperada: pedido.quantidadeEsperadaTotal,
      quantidadeApontada,
    }];
  });
  if (divergencias.length > 0) {
    falha(409, "IBC_DIVERGENCIA_PEDIDO", "A quantidade apontada diverge da esperada neste pedido", { divergencias });
  }

  return { entradas, efeitos, ficaram, stages, abatimentos, creditosContainer };
}
