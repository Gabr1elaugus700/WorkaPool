import { Role } from "@prisma/client";
import { AppError } from "../../../utils/AppError";

export function assertCanCancelarInspecaoEntradaIbc(role: Role): void {
  if (role === Role.ADMIN || role === Role.GERENTE_DPTO) return;
  throw new AppError({
    message: "Apenas ADMIN e GERENTE_DPTO podem cancelar a inspeção e a entrada",
    statusCode: 403,
    code: "IBC_CANCELAR_INSPECAO_ENTRADA_FORBIDDEN",
  });
}
