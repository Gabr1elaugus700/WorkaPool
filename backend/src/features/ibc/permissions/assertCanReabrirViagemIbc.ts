import { Role } from "@prisma/client";
import { AppError } from "../../../utils/AppError";

export function assertCanReabrirViagemIbc(role: Role): void {
  if (role === Role.ADMIN || role === Role.GERENTE_DPTO) return;
  throw new AppError({
    message: "Apenas ADMIN e GERENTE_DPTO podem reabrir a viagem",
    statusCode: 403,
    code: "IBC_VIAGEM_REABERTURA_FORBIDDEN",
  });
}
