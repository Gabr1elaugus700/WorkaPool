import type { Prisma } from "@prisma/client";
import type {
  ChecklistEntradaGravado,
  ContextoChecklistEntrada,
  DecidirAberturaEntrada,
  DecidirConclusaoEntrada,
  DefinicaoChecklistEntrada,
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
   * Trava o IBC e relê o contexto. `criar` grava o vínculo. `substituir` apaga
   * o checklist de entrada indicado e grava o novo. `manter` devolve o vínculo
   * que já está no IBC. Não grava inspeção e não recalcula aptidão.
   */
  definirChecklistEntrada(
    ibcId: string,
    checklistModeloId: string,
    decidir: (contexto: ContextoChecklistEntrada | null) => DefinicaoChecklistEntrada,
  ): Promise<ChecklistEntradaGravado>;

  /** Trava o IBC e conclui a entrada pendente. `db` participa da transação do chamador. */
  concluir(
    ibcId: string,
    decidir: DecidirConclusaoEntrada,
    db?: Prisma.TransactionClient,
  ): Promise<EntradaPatioConcluida>;
}
