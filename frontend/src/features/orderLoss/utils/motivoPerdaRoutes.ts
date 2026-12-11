import type { UserRole } from "@/features/users/types/user.types";

export const MOTIVOS_PERDA_PATH = "/order-loss/motivos";

export const MOTIVOS_PERDA_ROLES = ["ADMIN", "GERENTE_DPTO"] as const satisfies readonly UserRole[];
