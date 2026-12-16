import { Role } from "@prisma/client";
import { AppError } from "../../../utils/AppError";
import type { EscopoLeituraAberturas } from "../types/AberturaPainel.types";

const PAPEIS_COM_LISTA_COMPLETA: readonly Role[] = [
  Role.ADMIN,
  Role.ALMOX,
  Role.LOGISTICA,
  Role.GERENTE_DPTO,
];

/**
 * ADMIN, ALMOX, LOGISTICA e GERENTE_DPTO leem todas as linhas.
 * VENDAS lê o próprio `codRep`. Sem inteiro maior que zero, o documento vem vazio.
 * 999 no JWT é um codRep concreto, não o curinga "todos".
 */
export function assertCanLerAberturas(
  role: Role,
  codRep: number | undefined,
): EscopoLeituraAberturas {
  if (PAPEIS_COM_LISTA_COMPLETA.includes(role)) return { tipo: "todas" };
  if (role !== Role.VENDAS) {
    throw new AppError({
      message: "Sem permissão para ler o painel de aberturas",
      statusCode: 403,
      code: "IBC_ABERTURAS_FORBIDDEN",
    });
  }
  if (typeof codRep === "number" && Number.isInteger(codRep) && codRep > 0) {
    return { tipo: "codRep", codRep };
  }
  return { tipo: "nenhum" };
}
