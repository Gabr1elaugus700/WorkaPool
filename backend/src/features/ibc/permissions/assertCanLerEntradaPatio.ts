import { Role } from "@prisma/client";
import { AppError } from "../../../utils/AppError";

/** Coluna Entrada no pátio. Operar a entrada continua em `assertCanOperarEntradaPatio`. */
export function assertCanLerEntradaPatio(role: Role): void {
  if (role === Role.ADMIN || role === Role.ALMOX || role === Role.GERENTE_DPTO) return;
  throw new AppError({
    message: "Apenas ADMIN, ALMOX e GERENTE_DPTO podem ver a entrada no pátio",
    statusCode: 403,
    code: "IBC_ENTRADA_LEITURA_FORBIDDEN",
  });
}
