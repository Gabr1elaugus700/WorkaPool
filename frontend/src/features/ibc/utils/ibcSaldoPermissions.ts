import type { UserRole } from "@/features/users/types/user.types";

const LEITURA = ["ADMIN", "ALMOX", "LOGISTICA", "GERENTE_DPTO", "VENDAS"] as const satisfies readonly UserRole[];
const AJUSTE = ["ADMIN", "ALMOX", "GERENTE_DPTO"] as const satisfies readonly UserRole[];

export const ibcSaldoPermissions = {
  readRoles: LEITURA,
  writeRoles: AJUSTE,
  canRead(role: string | undefined): boolean {
    return (LEITURA as readonly string[]).includes(role ?? "");
  },
  canWrite(role: string | undefined): boolean {
    return (AJUSTE as readonly string[]).includes(role ?? "");
  },
};
