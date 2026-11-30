import { AppError } from "../../../utils/AppError";
import { agregarSaldoIbc } from "./agregarSaldoIbc";
import type { LancamentoSaldoIbc, NovoLancamentoSaldoIbc } from "../types/saldoIbc.types";

export type PedidoLancamentoManualSaldo =
  | { tipo: "CREDITO_RETORNO"; ibcId: string; motivo: string }
  | { tipo: "ABATIMENTO"; codRep: number | null; codCli: string; quantidade: number; motivo: string }
  | {
      tipo: "AJUSTE";
      codRep: number;
      codCli?: string | null;
      cliente?: string | null;
      quantidade: number;
      motivo: string;
    };

function motivoObrigatorio(motivo: string): string {
  const texto = motivo.trim();
  if (!texto) {
    throw new AppError({
      message: "Informe o motivo do lançamento",
      statusCode: 422,
      code: "IBC_SALDO_MOTIVO_OBRIGATORIO",
    });
  }
  return texto;
}

function chave(item: Pick<LancamentoSaldoIbc, "expedicaoIbcId" | "ibcId">): string {
  return `${item.expedicaoIbcId ?? ""}:${item.ibcId ?? ""}`;
}

function saldoCliente(
  lancamentos: readonly LancamentoSaldoIbc[],
  codRep: number | null,
  codCli: string | null,
): number {
  const vendedor = agregarSaldoIbc(lancamentos).find((item) => item.codRep === codRep);
  return vendedor?.clientes.find((item) => item.codCli === codCli)?.saldo ?? 0;
}

function nomeCliente(lancamentos: readonly LancamentoSaldoIbc[], codRep: number | null, codCli: string | null): string | null {
  return lancamentos.find((item) => item.codRep === codRep && item.codCli === codCli && item.cliente)?.cliente ?? null;
}

/** Monta o lançamento manual. Não grava e não olha a entrada no pátio. */
export function planejarLancamentoManualSaldoIbc(input: {
  pedido: PedidoLancamentoManualSaldo;
  actorId: string;
  existentes: readonly LancamentoSaldoIbc[];
}): NovoLancamentoSaldoIbc {
  const motivo = motivoObrigatorio(input.pedido.motivo);
  const pedido = input.pedido;

  if (pedido.tipo === "CREDITO_RETORNO") {
    const dividas = input.existentes.filter((item) => item.tipo === "DIVIDA" && item.ibcId === pedido.ibcId);
    const creditadas = new Set(
      input.existentes.filter((item) => item.tipo === "CREDITO_RETORNO").map(chave),
    );
    const abertas = dividas
      .filter((item) => !creditadas.has(chave(item)))
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    if (dividas.length > 0 && abertas.length === 0) {
      throw new AppError({
        message: "Este IBC já tem crédito de retorno",
        statusCode: 409,
        code: "IBC_SALDO_CREDITO_DUPLICADO",
      });
    }
    const divida = abertas[0];
    if (!divida) {
      throw new AppError({
        message: "Não há dívida em aberto para este IBC",
        statusCode: 409,
        code: "IBC_SALDO_CREDITO_SEM_DIVIDA",
      });
    }
    if (saldoCliente(input.existentes, divida.codRep, divida.codCli) < 1) {
      throw new AppError({
        message: "O saldo deste cliente não cobre o crédito",
        statusCode: 409,
        code: "IBC_SALDO_SALDO_INSUFICIENTE",
      });
    }
    return {
      tipo: "CREDITO_RETORNO",
      quantidade: -1,
      codRep: divida.codRep,
      codCli: divida.codCli,
      cliente: divida.cliente,
      numPed: divida.numPed,
      ibcId: divida.ibcId,
      identificador: divida.identificador,
      expedicaoIbcId: divida.expedicaoIbcId,
      codCar: divida.codCar,
      motivo,
      actorId: input.actorId,
    };
  }

  if (pedido.tipo === "ABATIMENTO") {
    if (!Number.isInteger(pedido.quantidade) || pedido.quantidade <= 0) {
      throw new AppError({
        message: "O abatimento precisa de uma quantidade inteira maior que zero",
        statusCode: 422,
        code: "IBC_SALDO_QUANTIDADE_INVALIDA",
      });
    }
    if (saldoCliente(input.existentes, pedido.codRep, pedido.codCli) < pedido.quantidade) {
      throw new AppError({
        message: "O abatimento passa do saldo em aberto deste cliente",
        statusCode: 409,
        code: "IBC_SALDO_ABATIMENTO_ACIMA",
      });
    }
    return {
      tipo: "ABATIMENTO",
      quantidade: -pedido.quantidade,
      codRep: pedido.codRep,
      codCli: pedido.codCli,
      cliente: nomeCliente(input.existentes, pedido.codRep, pedido.codCli),
      numPed: null,
      ibcId: null,
      identificador: null,
      expedicaoIbcId: null,
      codCar: null,
      motivo,
      actorId: input.actorId,
    };
  }

  if (!Number.isInteger(pedido.quantidade) || pedido.quantidade === 0) {
    throw new AppError({
      message: "O ajuste precisa de uma quantidade inteira diferente de zero",
      statusCode: 422,
      code: "IBC_SALDO_QUANTIDADE_INVALIDA",
    });
  }
  return {
    tipo: "AJUSTE",
    quantidade: pedido.quantidade,
    codRep: pedido.codRep,
    codCli: pedido.codCli ?? null,
    cliente: pedido.cliente?.trim() || nomeCliente(input.existentes, pedido.codRep, pedido.codCli ?? null),
    numPed: null,
    ibcId: null,
    identificador: null,
    expedicaoIbcId: null,
    codCar: null,
    motivo,
    actorId: input.actorId,
  };
}
