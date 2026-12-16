import { Role } from "@prisma/client";
import type {
  AberturaNoFechamento,
  AlertaPedidoAberturaRepository,
  FotoPedidoAlerta,
  NovoAlertaPedidoAbertura,
  TransacaoAlertaPedidoAbertura,
  UsuarioCandidatoAlerta,
} from "../repositories/AlertaPedidoAberturaRepository";
import {
  montarTextoAlertaPedidoAbertura,
  type AberturaAnteriorNoAlerta,
  type PedidoNovoNoAlerta,
} from "../services/montarTextoAlertaPedidoAbertura";
import { resolverCodRepPedidoFechado } from "../services/resolverCodRepPedidoFechado";

export const CONSUMER_ALERTA_PEDIDO_ABERTURA = "IBC_ALERTA_PEDIDO_ABERTURA";

export type GerarAlertasPedidoAberturaInput = {
  eventId: string;
  cargaId: string;
  codCar: number;
};

export type GerarAlertasPedidoAberturaResult = {
  inseridos: number;
};

type Portas = Pick<AlertaPedidoAberturaRepository, "executarEmTransacao">;

export class GerarAlertasPedidoAberturaUseCase {
  private readonly portas: Portas;

  constructor(portas: Portas) {
    this.portas = portas;
  }

  async execute(
    input: GerarAlertasPedidoAberturaInput,
  ): Promise<GerarAlertasPedidoAberturaResult> {
    try {
      return await this.portas.executarEmTransacao((tx) => this.gerar(input, tx));
    } catch (error: unknown) {
      if (isEventoJaProcessado(error)) return { inseridos: 0 };
      throw error;
    }
  }

  private async gerar(
    input: GerarAlertasPedidoAberturaInput,
    tx: TransacaoAlertaPedidoAbertura,
  ): Promise<GerarAlertasPedidoAberturaResult> {
    const carga = await tx.carregarCarga(input.cargaId);
    if (!carga) {
      throw new Error(
        `Carga ${input.cargaId} não encontrada para o alerta de pedido com abertura`,
      );
    }
    if (!carga.fechadaEm) {
      throw new Error(
        `Carga ${input.cargaId} ainda não tem fechamento para o alerta de pedido com abertura`,
      );
    }

    const porCliente = agruparFotosElegiveis(carga.fotos);
    if (porCliente.size === 0) {
      await tx.marcarProcessado(CONSUMER_ALERTA_PEDIDO_ABERTURA, input.eventId);
      return { inseridos: 0 };
    }

    const aberturas = await tx.listarAberturasNoFechamento(
      [...porCliente.keys()],
      carga.fechadaEm,
    );
    const aberturasPorCliente = agruparAberturas(aberturas);
    const planos = planejarAlertas(
      input.cargaId,
      carga.codCar,
      carga.fechadaEm,
      carga.pedidosFechados,
      porCliente,
      aberturasPorCliente,
    );
    if (planos.length === 0) {
      await tx.marcarProcessado(CONSUMER_ALERTA_PEDIDO_ABERTURA, input.eventId);
      return { inseridos: 0 };
    }

    const codReps = [...new Set(planos.flatMap((plano) => [...plano.codReps]))];
    const candidatos = await tx.listarDestinatarios(codReps);
    const alertas = planos.map((plano) => paraNovoAlerta(plano, candidatos));
    const inseridos = await tx.inserirAlertas(alertas);
    await tx.marcarProcessado(CONSUMER_ALERTA_PEDIDO_ABERTURA, input.eventId);
    return { inseridos };
  }
}

type PlanoAlerta = {
  cargaId: string;
  codCar: number;
  codCli: string;
  cliente: string;
  texto: string;
  fechadaEm: Date;
  codReps: ReadonlySet<number>;
};

function agruparFotosElegiveis(fotos: readonly FotoPedidoAlerta[]): Map<string, FotoPedidoAlerta[]> {
  const porCliente = new Map<string, FotoPedidoAlerta[]>();
  for (const foto of fotos) {
    if (!ehPedidoContainerNovo(foto) || foto.codCli === null || foto.codCli.length === 0) continue;
    const grupo = porCliente.get(foto.codCli) ?? [];
    grupo.push(foto);
    porCliente.set(foto.codCli, grupo);
  }
  return porCliente;
}

function ehPedidoContainerNovo(foto: FotoPedidoAlerta): boolean {
  return !foto.ibcInvalido && foto.quantidadeEsperadaTotal > 0;
}

function agruparAberturas(
  aberturas: readonly AberturaNoFechamento[],
): Map<string, AberturaNoFechamento[]> {
  const porCliente = new Map<string, AberturaNoFechamento[]>();
  for (const abertura of aberturas) {
    const grupo = porCliente.get(abertura.codCli) ?? [];
    grupo.push(abertura);
    porCliente.set(abertura.codCli, grupo);
  }
  return porCliente;
}

function planejarAlertas(
  cargaId: string,
  codCar: number,
  fechadaEm: Date,
  pedidosFechados: unknown,
  porCliente: Map<string, FotoPedidoAlerta[]>,
  aberturasPorCliente: Map<string, AberturaNoFechamento[]>,
): PlanoAlerta[] {
  const planos: PlanoAlerta[] = [];
  for (const codCli of [...porCliente.keys()].sort((a, b) => a.localeCompare(b, "pt-BR"))) {
    const fotos = porCliente.get(codCli) ?? [];
    const linhas = aberturasPorCliente.get(codCli) ?? [];
    if (linhas.length === 0) continue;

    const pedidosNovos: PedidoNovoNoAlerta[] = fotos.map((foto) => ({
      numPed: foto.numPed,
      codRep: resolverCodRepPedidoFechado(pedidosFechados, foto.numPed),
    }));
    const grupos = contarPorCodRep(linhas);
    const codReps = new Set<number>();
    for (const pedido of pedidosNovos) {
      if (pedido.codRep !== null) codReps.add(pedido.codRep);
    }
    for (const grupo of grupos) {
      if (grupo.codRep !== null) codReps.add(grupo.codRep);
    }
    const cliente = [...fotos].sort((a, b) =>
      a.numPed.localeCompare(b.numPed, "pt-BR", { numeric: true }),
    )[0]?.cliente ?? "";

    planos.push({
      cargaId,
      codCar,
      codCli,
      cliente,
      fechadaEm,
      codReps,
      texto: montarTextoAlertaPedidoAbertura({
        cliente,
        codCli,
        codCar,
        pedidosNovos,
        aberturas: grupos,
      }),
    });
  }
  return planos;
}

function contarPorCodRep(linhas: readonly AberturaNoFechamento[]): AberturaAnteriorNoAlerta[] {
  const mapa = new Map<string, AberturaAnteriorNoAlerta>();
  for (const linha of linhas) {
    const codRep = resolverCodRepPedidoFechado(linha.pedidosFechados, linha.numPed);
    const chave = codRep === null ? "null" : String(codRep);
    const atual = mapa.get(chave);
    if (atual) {
      atual.quantidade += 1;
      continue;
    }
    mapa.set(chave, { codRep, quantidade: 1 });
  }
  return [...mapa.values()];
}

function paraNovoAlerta(
  plano: PlanoAlerta,
  candidatos: readonly UsuarioCandidatoAlerta[],
): NovoAlertaPedidoAbertura {
  const userIds = new Set<string>();
  for (const usuario of candidatos) {
    if (usuario.role === Role.GERENTE_DPTO || usuario.role === Role.ADMIN) {
      userIds.add(usuario.id);
      continue;
    }
    if (
      usuario.role === Role.VENDAS &&
      usuario.isActive &&
      plano.codReps.has(usuario.codRep)
    ) {
      userIds.add(usuario.id);
    }
  }
  return {
    cargaId: plano.cargaId,
    codCar: plano.codCar,
    codCli: plano.codCli,
    cliente: plano.cliente,
    texto: plano.texto,
    fechadaEm: plano.fechadaEm,
    userIds: [...userIds],
  };
}

function isEventoJaProcessado(error: unknown): boolean {
  if (codigoPrisma(error) === "P2002") return true;
  if (typeof error === "object" && error !== null && "cause" in error) {
    return codigoPrisma(error.cause) === "P2002";
  }
  return false;
}

function codigoPrisma(error: unknown): string | null {
  if (typeof error !== "object" || error === null || !("code" in error)) return null;
  return typeof error.code === "string" ? error.code : null;
}
