import type { Prisma } from "@prisma/client";
import type {
  ChecklistEntradaGravado,
  ContextoChecklistEntrada,
  DecidirAberturaEntrada,
  DecidirConclusaoEntrada,
  EntradaPatioAberta,
  EntradaPatioConcluida,
  EntradaPatioFilaItem,
} from "../types/IbcEntradaPatio.types";

export interface IIbcEntradaPatioRepository {
  /**
   * Trava o IBC e grava a entrada pendente na mesma transação.
   * `db` é a transação do chamador (Fechar Viagem, #38); sem ela, abre a própria.
   */
  abrir(
    ibcId: string,
    decidir: DecidirAberturaEntrada,
    db?: Prisma.TransactionClient,
  ): Promise<EntradaPatioAberta>;

  listPendentes(): Promise<EntradaPatioFilaItem[]>;

  lerContextoChecklistEntrada(ibcId: string): Promise<ContextoChecklistEntrada | null>;

  /**
   * Trava o IBC, relê o contexto e grava só o vínculo que `decidir` devolve.
   * Não apaga vínculo, não grava inspeção e não recalcula aptidão.
   */
  definirChecklistEntrada(
    ibcId: string,
    checklistModeloId: string,
    decidir: (contexto: ContextoChecklistEntrada | null) => ChecklistEntradaGravado,
  ): Promise<ChecklistEntradaGravado>;

  /** Trava o IBC e conclui a entrada pendente. `db` participa da transação do chamador. */
  concluir(
    ibcId: string,
    decidir: DecidirConclusaoEntrada,
    db?: Prisma.TransactionClient,
  ): Promise<EntradaPatioConcluida>;
}
