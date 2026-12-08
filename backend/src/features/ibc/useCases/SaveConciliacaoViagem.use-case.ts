import { Role } from "@prisma/client";
import { AppError } from "../../../utils/AppError";
import { assertCanFecharViagemIbc } from "../permissions/assertCanFecharViagemIbc";
import { IIbcExpedicaoRepository } from "../repositories/IIbcExpedicaoRepository";
import {
  ClassificacaoTrocaSalva,
  IIbcConciliacaoRepository,
  LinhaChegaramAMaisSalva,
  SalvarConciliacaoData,
} from "../repositories/IbcConciliacaoRepository";
import { assertIbcCompativelNaVolta } from "../services/assertIbcCompativelNaVolta";
import { GruposConfiguradosLookup } from "../services/carregarCompatibilidadeDePedidos";
import { conciliacaoViagem, DestinoConciliacaoIbc, ModalidadeConciliacaoIbc, RecusaApontamento } from "../services/conciliacaoViagem";
import { CargaPedidoIbcSnapshot } from "../types/IbcExpedicao.types";
import { loadCargaFotoExpedicao } from "./loadCargaFotoExpedicao";
import { ConciliacaoViagemView, GetConciliacaoViagemUseCase } from "./GetConciliacaoViagem.use-case";

export type SalvarConciliacaoInput = {
  codCar: number;
  actorRole: Role;
  actorId: string;
  itens: Array<{
    alocacaoIbcId: string;
    destino: DestinoConciliacaoIbc;
    numPed?: string | null;
    modalidade?: ModalidadeConciliacaoIbc | null;
    classificacaoTroca?: ClassificacaoTrocaSalva | null;
    identificadorVoltou?: string | null;
  }>;
  retornosSemId: Array<{ chaveCliente: string; quantidadePapel: number; confirmouDivergencia?: boolean }>;
  chegaramAMais?: number;
  chegaramAMaisLinhas?: Array<{ identificador?: string | null; semIdentificador?: boolean }>;
};

function falha(statusCode: number, code: string, message: string, details: unknown): never {
  throw new AppError({ statusCode, code, message, details });
}

export class SaveConciliacaoViagemUseCase {
  private readonly consultar: GetConciliacaoViagemUseCase;

  constructor(
    private readonly expedicoes: IIbcExpedicaoRepository,
    private readonly conciliacoes: IIbcConciliacaoRepository,
    private readonly grupos?: GruposConfiguradosLookup,
  ) {
    this.consultar = new GetConciliacaoViagemUseCase(expedicoes, conciliacoes);
  }

  async execute(input: SalvarConciliacaoInput): Promise<ConciliacaoViagemView> {
    assertCanFecharViagemIbc(input.actorRole);
    const { carga, pedidosIbc } = await loadCargaFotoExpedicao(this.expedicoes, input.codCar);
    const expedicao = await this.conciliacoes.findPorCarga(carga.id);
    if (!expedicao) falha(409, "IBC_EXPEDICAO_AUSENTE", `Carga ${input.codCar} não tem expedição IBC fechada`, { codCar: input.codCar });
    if (expedicao.viagemFechadaEm) falha(409, "IBC_VIAGEM_JA_FECHADA", "A viagem já foi fechada", { codCar: input.codCar });

    const [alocacoes, marcas] = await Promise.all([
      this.expedicoes.listAlocacoesByCargaId(carga.id),
      this.conciliacoes.listMarcas(expedicao.id),
    ]);
    const chaves = new Set(conciliacaoViagem.clientes(pedidosIbc).map((cliente) => cliente.chaveCliente));
    const entradas = new Map(marcas.map((marca) => [marca.alocacaoIbcId, marca.ibcEntradaId]));
    const pedidos = new Map(pedidosIbc.map((pedido) => [pedido.numPed, pedido]));
    const identificadores = [
      ...(input.itens ?? []).flatMap((item) => item.identificadorVoltou?.trim() ? [item.identificadorVoltou.trim()] : []),
      ...(input.chegaramAMaisLinhas ?? []).flatMap((linha) => linha.identificador?.trim() ? [linha.identificador.trim()] : []),
    ];
    const conhecidos = identificadores.length > 0
      ? await this.conciliacoes.findPorIdentificadores(identificadores)
      : [];
    const normalizado = normalizar(
      { ...input, retornosSemId: input.retornosSemId ?? [], itens: input.itens ?? [] },
      alocacoes,
      entradas,
      chaves,
      pedidos,
      new Map(conhecidos.map((ibc) => [ibc.identificador.toUpperCase(), ibc.id])),
    );
    await assertIbcCompativelNaVolta({
      alocacoes,
      marcas: normalizado.marcas,
      pedidos: pedidosIbc,
      carregarIbcs: (ids) => this.expedicoes.listCompatibilidadePorIds(ids),
      lookup: this.grupos,
    });
    await this.conciliacoes.save({
      expedicaoIbcId: expedicao.id,
      lancadoPorId: input.actorId,
      ...normalizado,
      chegaramAMais: input.chegaramAMais ?? 0,
    });
    return this.consultar.execute({ codCar: input.codCar, actorRole: input.actorRole });
  }
}

function recusarApontamento(alocacaoIbcId: string, destino: DestinoConciliacaoIbc, motivo: RecusaApontamento): never {
  const details = { alocacaoIbcId, destino };
  if (motivo === "MODALIDADE") {
    falha(422, "IBC_CONCILIACAO_MODALIDADE", "A modalidade vem do pedido e não entra no corpo", details);
  }
  if (motivo === "FORA") {
    falha(409, "IBC_CONCILIACAO_FORA_DA_VIAGEM", "Pedido fora da viagem", details);
  }
  falha(422, "IBC_CONCILIACAO_PEDIDO", "Ficou e troca exigem um pedido elegível; retornou não tem pedido", details);
}

function normalizar(
  input: SalvarConciliacaoInput,
  alocacoes: Array<{ id: string; identificador: string }>,
  entradas: Map<string, string | null>,
  chaves: Set<string>,
  pedidos: Map<string, CargaPedidoIbcSnapshot>,
  ibcPorIdentificador: Map<string, string>,
): Pick<SalvarConciliacaoData, "marcas" | "retornos" | "chegaramAMaisLinhas"> {
  const vistas = new Set<string>();
  const marcas = input.itens.map((item) => {
    if (vistas.has(item.alocacaoIbcId)) {
      falha(400, "IBC_CONCILIACAO_INVALID_BODY", "IBC repetido na conciliação", { alocacaoIbcId: item.alocacaoIbcId });
    }
    vistas.add(item.alocacaoIbcId);
    if (!alocacoes.some((alocacao) => alocacao.id === item.alocacaoIbcId)) {
      falha(409, "IBC_CONCILIACAO_FORA_DA_VIAGEM", "IBC fora da viagem", { alocacaoIbcId: item.alocacaoIbcId });
    }
    const numPed = item.numPed ?? null;
    const resolvido = conciliacaoViagem.resolverApontamento({
      destino: item.destino,
      numPed,
      modalidade: item.modalidade ?? null,
      pedido: numPed == null ? null : pedidos.get(numPed) ?? null,
    });
    if (!resolvido.ok) recusarApontamento(item.alocacaoIbcId, item.destino, resolvido.motivo);
    const classificacao = classificarTroca(item, alocacoes, ibcPorIdentificador);
    if (classificacao.destino === "RETORNOU") {
      return {
        alocacaoIbcId: item.alocacaoIbcId,
        destino: "RETORNOU" as const,
        modalidade: null,
        numPed: null,
      };
    }
    if (
      classificacao.destino === "TROCA"
      && resolvido.modalidade === "VENDA"
      && classificacao.classificacaoTroca !== "SEM_IDENTIFICADOR"
    ) {
      falha(422, "IBC_INCLUSO_SEM_TROCA", "Pedido de embalagem inclusa não aceita troca", {
        alocacaoIbcId: item.alocacaoIbcId,
        numPed: resolvido.numPed,
      });
    }
    return {
      alocacaoIbcId: item.alocacaoIbcId,
      destino: item.destino,
      modalidade: resolvido.modalidade,
      numPed: resolvido.numPed,
      ...(classificacao.classificacaoTroca
        ? { classificacaoTroca: classificacao.classificacaoTroca, ibcVoltouId: classificacao.ibcVoltouId }
        : {}),
    };
  });

  const destinosPorId = new Map(input.itens.map((item) => [item.alocacaoIbcId, item.destino]));
  for (const [alocacaoIbcId, entradaId] of entradas) {
    if (entradaId && destinosPorId.get(alocacaoIbcId) !== "TROCA") {
      falha(409, "IBC_TROCA_JA_VINCULADA", "A troca já tem IBC de entrada vinculado", { alocacaoIbcId });
    }
  }
  const chavesVistas = new Set<string>();
  const retornos = input.retornosSemId.map((retorno) => {
    if (chavesVistas.has(retorno.chaveCliente)) {
      falha(400, "IBC_CONCILIACAO_INVALID_BODY", "Cliente repetido na conciliação", { chaveCliente: retorno.chaveCliente });
    }
    if (!chaves.has(retorno.chaveCliente)) {
      falha(409, "IBC_CONCILIACAO_FORA_DA_VIAGEM", "Cliente fora da viagem", { chaveCliente: retorno.chaveCliente });
    }
    chavesVistas.add(retorno.chaveCliente);
    return {
      chaveCliente: retorno.chaveCliente,
      quantidadePapel: retorno.quantidadePapel,
      confirmouDivergencia: retorno.confirmouDivergencia ?? false,
    };
  });
  return {
    marcas,
    retornos,
    chegaramAMaisLinhas: input.chegaramAMaisLinhas
      ? resolverChegaramAMais(input.chegaramAMaisLinhas, ibcPorIdentificador)
      : undefined,
  };
}

function classificarTroca(
  item: SalvarConciliacaoInput["itens"][number],
  alocacoes: Array<{ id: string; identificador: string }>,
  ibcPorIdentificador: Map<string, string>,
): { destino: DestinoConciliacaoIbc; classificacaoTroca: ClassificacaoTrocaSalva | null; ibcVoltouId: string | null } {
  if (item.destino !== "TROCA" || !item.classificacaoTroca) {
    return { destino: item.destino, classificacaoTroca: null, ibcVoltouId: null };
  }
  if (item.classificacaoTroca !== "REALIZADA") {
    return { destino: "TROCA", classificacaoTroca: item.classificacaoTroca, ibcVoltouId: null };
  }
  const identificador = item.identificadorVoltou?.trim() ?? "";
  if (!identificador) {
    falha(422, "IBC_TROCA_VOLTOU_INVALIDO", "Informe o identificador do container que voltou", { alocacaoIbcId: item.alocacaoIbcId });
  }
  const linha = alocacoes.find((alocacao) => alocacao.id === item.alocacaoIbcId);
  if (linha && linha.identificador.toUpperCase() === identificador.toUpperCase()) {
    return { destino: "RETORNOU", classificacaoTroca: null, ibcVoltouId: null };
  }
  const ibcVoltouId = ibcPorIdentificador.get(identificador.toUpperCase());
  if (!ibcVoltouId) {
    falha(422, "IBC_TROCA_VOLTOU_NAO_ENCONTRADO", "Não há IBC com esse identificador", { identificador });
  }
  return { destino: "TROCA", classificacaoTroca: "REALIZADA", ibcVoltouId };
}

function resolverChegaramAMais(
  linhas: NonNullable<SalvarConciliacaoInput["chegaramAMaisLinhas"]>,
  ibcPorIdentificador: Map<string, string>,
): LinhaChegaramAMaisSalva[] {
  const vistas = new Set<string>();
  return linhas.map((linha) => {
    if (linha.semIdentificador) return { ibcId: null, semIdentificador: true, identificador: null };
    const identificador = linha.identificador?.trim() ?? "";
    if (!identificador) {
      falha(422, "IBC_CHEGARAM_A_MAIS_INVALIDO", "Cada excedente precisa de identificador ou de ficar sem identificador", {});
    }
    const chave = identificador.toUpperCase();
    if (vistas.has(chave)) falha(422, "IBC_CICLO_IBC_REPETIDO", "Este container já foi informado", { identificador });
    vistas.add(chave);
    const ibcId = ibcPorIdentificador.get(chave);
    if (!ibcId) falha(422, "IBC_TROCA_VOLTOU_NAO_ENCONTRADO", "Não há IBC com esse identificador", { identificador });
    return { ibcId, semIdentificador: false, identificador };
  });
}
