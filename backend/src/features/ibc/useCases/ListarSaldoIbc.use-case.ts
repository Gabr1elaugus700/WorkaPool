import { Role } from "@prisma/client";
import { agregarSaldoIbc } from "../services/agregarSaldoIbc";
import { assertCanLerSaldoIbc } from "../permissions/assertCanLerSaldoIbc";
import type { IIbcSaldoRepository } from "../repositories/IbcSaldoRepository";
import type { SaldoVendedorIbc } from "../types/saldoIbc.types";

export class ListarSaldoIbcUseCase {
  constructor(private readonly saldos: IIbcSaldoRepository) {}

  async execute(input: { role: Role; codRep: number | undefined }): Promise<SaldoVendedorIbc[]> {
    const escopo = assertCanLerSaldoIbc(input.role, input.codRep);
    if (escopo.tipo === "nenhum") return [];
    const vendedores = agregarSaldoIbc(await this.saldos.listar());
    if (escopo.tipo === "todas") return vendedores;
    return vendedores.filter((item) => item.codRep === escopo.codRep);
  }
}
