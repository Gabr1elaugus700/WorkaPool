import { Role } from "@prisma/client";
import { AppError } from "../../../utils/AppError";
import type { EscopoLeituraEmprestimosAtrasados } from "../types/EmprestimoAtrasado.types";

const LEITURA_COMPLETA: readonly Role[] = [
  Role.ADMIN,
  Role.ALMOX,
  Role.LOGISTICA,
  Role.GERENTE_DPTO,
];

/** ADMIN, ALMOX, LOGISTICA e GERENTE_DPTO leem todos. VENDAS lê o próprio codRep. */
export function assertCanLerSaldoIbc(
  role: Role,
  codRep: number | undefined,
): EscopoLeituraEmprestimosAtrasados {
  if (LEITURA_COMPLETA.includes(role)) return { tipo: "todas" };
  if (role !== Role.VENDAS) {
    throw new AppError({
      message: "Sem permissão para ler o saldo de IBC",
      statusCode: 403,
      code: "IBC_SALDO_FORBIDDEN",
    });
  }
  if (typeof codRep === "number" && Number.isInteger(codRep) && codRep > 0) {
    return { tipo: "codRep", codRep };
  }
  return { tipo: "nenhum" };
}
