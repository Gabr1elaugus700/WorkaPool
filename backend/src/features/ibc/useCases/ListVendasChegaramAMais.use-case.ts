import type { Role } from "@prisma/client";
import { assertCanFecharViagemIbc } from "../permissions/assertCanFecharViagemIbc";

export type VendaChegaramAMaisListaItem = {
  ibcId: string;
  identificador: string;
  cliente: string | null;
  codRep: number | null;
  numPed: string | null;
};

export interface ListVendasChegaramAMaisPort {
  listVendasPorIdentificador(termo: string): Promise<VendaChegaramAMaisListaItem[]>;
}

/** Busca, na empresa inteira, um IBC cuja baixa foi Venda. */
export class ListVendasChegaramAMaisUseCase {
  constructor(private readonly port: ListVendasChegaramAMaisPort) {}

  async execute(input: { termo: string; actorRole: Role }): Promise<VendaChegaramAMaisListaItem[]> {
    assertCanFecharViagemIbc(input.actorRole);
    const termo = input.termo.trim();
    if (termo.length === 0) return [];
    return this.port.listVendasPorIdentificador(termo);
  }
}
