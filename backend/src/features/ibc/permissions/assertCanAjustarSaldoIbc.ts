import { Role } from "@prisma/client";
import { AppError } from "../../../utils/AppError";

const PODE_AJUSTAR: readonly Role[] = [Role.ADMIN, Role.ALMOX, Role.GERENTE_DPTO];

export function assertCanAjustarSaldoIbc(role: Role): void {
  if (PODE_AJUSTAR.includes(role)) return;
  throw new AppError({
    message: "Apenas ADMIN, ALMOX e GERENTE_DPTO ajustam o saldo de IBC",
    statusCode: 403,
    code: "IBC_SALDO_FORBIDDEN",
  });
}
