import type { Role } from "@prisma/client";
import { assertCanOperarEntradaPatio } from "../permissions/assertCanOperarEntradaPatio";
import { IIbcEntradaPatioRepository } from "../repositories/IIbcEntradaPatioRepository";
import { decidirChecklistEntrada, ehChecklistDeEntrada } from "../services/escolherChecklistEntrada";
import {
  EntradaPatioFilaItem,
  EntradaPendenteLida,
} from "../types/IbcEntradaPatio.types";

export class ListEntradasPatioPendentesUseCase {
  private readonly entradas: Pick<IIbcEntradaPatioRepository, "listPendentes">;

  constructor(entradas: Pick<IIbcEntradaPatioRepository, "listPendentes">) {
    this.entradas = entradas;
  }

  async execute(actorRole: Role): Promise<EntradaPatioFilaItem[]> {
    assertCanOperarEntradaPatio(actorRole);
    const lidas = await this.entradas.listPendentes();
    return lidas.map(filaItemDaEntradaPendente);
  }
}

export function filaItemDaEntradaPendente(lida: EntradaPendenteLida): EntradaPatioFilaItem {
  const feitas = new Set(lida.inspecionados);
  const decisao = decidirChecklistEntrada({
    entrada: { abertoEm: lida.abertoEm, inspecionados: lida.inspecionados },
    vinculos: lida.vinculos,
    padroes: lida.padroes,
    catalogo: lida.catalogo,
  });
  return {
    id: lida.id,
    ibcId: lida.ibcId,
    identificador: lida.identificador,
    origem: lida.origem,
    abertoEm: lida.abertoEm,
    motivoInaptidao: lida.motivoInaptidao,
    checklists: lida.vinculos
      .filter(ehChecklistDeEntrada)
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))
      .map((vinculo) => ({
        checklistModeloId: vinculo.checklistModeloId,
        nome: vinculo.nome,
        inspecionada: feitas.has(vinculo.checklistModeloId),
      })),
    ...decisao,
  };
}
