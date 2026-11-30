import { Role } from "@prisma/client";
import { assertCanAjustarSaldoIbc } from "../permissions/assertCanAjustarSaldoIbc";
import type { IIbcSaldoRepository } from "../repositories/IbcSaldoRepository";
import {
  planejarLancamentoManualSaldoIbc,
  type PedidoLancamentoManualSaldo,
} from "../services/planejarLancamentoManualSaldoIbc";

export class RegistrarLancamentoManualSaldoIbcUseCase {
  constructor(private readonly saldos: IIbcSaldoRepository) {}

  async execute(input: {
    role: Role;
    actorId: string;
    pedido: PedidoLancamentoManualSaldo;
  }): Promise<void> {
    assertCanAjustarSaldoIbc(input.role);
    const lancamento = planejarLancamentoManualSaldoIbc({
      pedido: input.pedido,
      actorId: input.actorId,
      existentes: await this.saldos.listar(),
    });
    await this.saldos.inserir(lancamento);
  }
}
