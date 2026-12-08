import type { UserRole } from "@/features/users/types/user.types";

/** Quem vê o quadro. Preparar, conciliar, fechar e operar a entrada continuam com ADMIN e ALMOX. */
export const IBC_EXPEDICAO_ROLES = ["ALMOX", "ADMIN", "GERENTE_DPTO"] as const satisfies readonly UserRole[];

export function canAccessExpedicaoIbc(role: string | undefined): boolean {
  return IBC_EXPEDICAO_ROLES.some((allowed) => allowed === role);
}
