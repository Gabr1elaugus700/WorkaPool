import { Role } from "@prisma/client";
import { AppError } from "../../../utils/AppError";
import { assertCanAjustarSaldoIbc } from "../permissions/assertCanAjustarSaldoIbc";
import type { IIbcSaldoRepository } from "../repositories/IbcSaldoRepository";
import {
  planejarLancamentoManualSaldoIbc,
  type PedidoLancamentoManualSaldo,
} from "../services/planejarLancamentoManualSaldoIbc";

function codigoPrisma(error: unknown): string | null {
  if (typeof error !== "object" || error === null || !("code" in error)) return null;
  return typeof error.code === "string" ? error.code : null;
}

export class RegistrarLancamentoManualSaldoIbcUseCase {
  constructor(private readonly saldos: IIbcSaldoRepository) {}

  async execute(input: {
    role: Role;
    actorId: string;
    pedido: PedidoLancamentoManualSaldo;
  }): Promise<void> {
    assertCanAjustarSaldoIbc(input.role);
    try {
      await this.saldos.aplicar((existentes) => planejarLancamentoManualSaldoIbc({
        pedido: input.pedido,
        actorId: input.actorId,
        existentes,
      }));
    } catch (error: unknown) {
      if (input.pedido.tipo === "CREDITO_RETORNO" && codigoPrisma(error) === "P2002") {
        throw new AppError({
          message: "Este IBC já tem crédito de retorno",
          statusCode: 409,
          code: "IBC_SALDO_CREDITO_DUPLICADO",
        });
      }
      throw error;
    }
  }
}
