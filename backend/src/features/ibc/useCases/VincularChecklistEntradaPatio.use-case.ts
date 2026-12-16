import type { Role } from "@prisma/client";
import { AppError } from "../../../utils/AppError";
import { assertCanOperarEntradaPatio } from "../permissions/assertCanOperarEntradaPatio";
import type { IIbcEntradaPatioRepository } from "../repositories/IIbcEntradaPatioRepository";
import { decidirChecklistEntrada, ehChecklistDeEntrada } from "../services/escolherChecklistEntrada";
import type {
  ChecklistEntradaGravado,
  ContextoChecklistEntrada,
  DefinicaoChecklistEntrada,
  EscolhaChecklistEntradaCard,
  FatosChecklistEntrada,
} from "../types/IbcEntradaPatio.types";
import { ibcChecklistNotFound } from "./GetIbcChecklist.use-case";

export type VincularChecklistEntradaPatioInput = {
  actorRole: Role;
  actorId: string;
  ibcId: string;
  checklistModeloId: string;
};

type EntradasChecklist = Pick<
  IIbcEntradaPatioRepository,
  "lerContextoChecklistEntrada" | "definirChecklistEntrada"
>;

export class VincularChecklistEntradaPatioUseCase {
  private readonly entradas: EntradasChecklist;
  private readonly now: () => Date;

  constructor(entradas: EntradasChecklist, now: () => Date = () => new Date()) {
    this.entradas = entradas;
    this.now = now;
  }

  async lerEscolha(ibcId: string): Promise<EscolhaChecklistEntradaCard> {
    const contexto = await this.entradas.lerContextoChecklistEntrada(ibcId);
    return decidirChecklistEntrada(fatosDaEntrada(exigirEntradaPendente(contexto, ibcId)));
  }

  async execute(input: VincularChecklistEntradaPatioInput): Promise<ChecklistEntradaGravado> {
    assertCanOperarEntradaPatio(input.actorRole);
    const vinculadoEm = this.now();
    return this.entradas.definirChecklistEntrada(input.ibcId, input.checklistModeloId, (contexto) => {
      const pendente = exigirEntradaPendente(contexto, input.ibcId);
      recusarChecklistIneligivel(pendente, input.checklistModeloId);
      const escolha = decidirChecklistEntrada(fatosDaEntrada(pendente)).escolha;
      if (escolha === "nenhuma") {
        throw new AppError({
          message: "Este IBC já tem checklist de entrada",
          statusCode: 409,
          code: "IBC_ENTRADA_CHECKLIST_JA_DEFINIDO",
          details: { id: input.ibcId },
        });
      }
      const gravado: ChecklistEntradaGravado = {
        ibcId: input.ibcId,
        checklistModeloId: input.checklistModeloId,
        situacao: "ENTRADA_PATIO",
        vinculadoPorId: input.actorId,
        vinculadoEm,
      };
      if (escolha === "substituir") {
        const atuais = pendente.vinculos.filter(ehChecklistDeEntrada);
        const atual = atuais[0];
        if (!atual || atuais.length !== 1) {
          throw new AppError({
            message: "Este IBC já tem checklist de entrada",
            statusCode: 409,
            code: "IBC_ENTRADA_CHECKLIST_JA_DEFINIDO",
            details: { id: input.ibcId },
          });
        }
        if (atual.checklistModeloId === input.checklistModeloId) {
          return {
            acao: "manter",
            gravado: {
              ibcId: input.ibcId,
              checklistModeloId: atual.checklistModeloId,
              situacao: "ENTRADA_PATIO",
              vinculadoPorId: atual.vinculadoPorId,
              vinculadoEm: atual.vinculadoEm,
            },
          };
        }
        return { acao: "substituir", removerChecklistModeloId: atual.checklistModeloId, gravado };
      }
      return { acao: "criar", gravado };
    });
  }
}

function exigirEntradaPendente(
  contexto: ContextoChecklistEntrada | null,
  ibcId: string,
): ContextoChecklistEntrada & { entrada: NonNullable<ContextoChecklistEntrada["entrada"]> } {
  if (!contexto || contexto.baixadoEm != null) {
    throw new AppError({
      message: "IBC não encontrado",
      statusCode: 404,
      code: "IBC_NOT_FOUND",
      details: { id: ibcId },
    });
  }
  if (!contexto.entrada) {
    throw new AppError({
      message: "Este IBC não tem entrada no pátio pendente",
      statusCode: 404,
      code: "IBC_ENTRADA_NAO_ENCONTRADA",
      details: { id: ibcId },
    });
  }
  return { ...contexto, entrada: contexto.entrada };
}

function fatosDaEntrada(
  contexto: ContextoChecklistEntrada & { entrada: NonNullable<ContextoChecklistEntrada["entrada"]> },
): FatosChecklistEntrada {
  return {
    entrada: contexto.entrada,
    vinculos: contexto.vinculos,
    padroes: contexto.padroes,
    catalogo: contexto.catalogo,
  };
}

function recusarChecklistIneligivel(
  contexto: ContextoChecklistEntrada,
  checklistModeloId: string,
): void {
  const modeloSolicitado = contexto.modeloSolicitado;
  if (!modeloSolicitado || modeloSolicitado.checklistModeloId !== checklistModeloId) throw ibcChecklistNotFound();
  if (!modeloSolicitado.ativo) {
    throw new AppError({
      message: "Checklist inativo não pode ser vinculado",
      statusCode: 422,
      code: "IBC_CHECKLIST_INATIVO",
      details: { checklistModeloId },
    });
  }
  if (modeloSolicitado.tipo !== "IBC") {
    throw new AppError({
      message: "Só checklists de IBC podem ser vinculados a um IBC",
      statusCode: 422,
      code: "IBC_CHECKLIST_TIPO_INVALIDO",
      details: { checklistModeloId, tipo: modeloSolicitado.tipo },
    });
  }
  if (!ehChecklistDeEntrada(modeloSolicitado)) {
    throw new AppError({
      message: "Este checklist não tem o momento Entrada no pátio",
      statusCode: 422,
      code: "IBC_ENTRADA_CHECKLIST_SEM_MOMENTO",
      details: { checklistModeloId },
    });
  }
}
