import type { UserRole } from "@/features/users/types/user.types";
import { filterIbcPageTabs, type IbcPageTab } from "./filterIbcPageTabs";

const PAINEL_ROLES = ["ADMIN", "ALMOX", "VENDAS", "LOGISTICA", "GERENTE_DPTO"] as const satisfies readonly UserRole[];

const TABS = [
  {
    id: "painel",
    to: "/controle-ibc",
    label: "Aberturas",
    allowedRoles: PAINEL_ROLES,
  },
] as const satisfies readonly IbcPageTab[];

export type ControleIbcSection = (typeof TABS)[number]["id"];

export type ControleIbcAccess =
  | { status: "ok" }
  | { status: "redirect"; to: string }
  | { status: "denied" };

/** O painel é a única seção do Controle IBC. O saldo abre por botão, não por aba. */
export const controleIbcSections = {
  tabs: TABS,
  saldoTo: "/controle-ibc/saldo",
  roles: PAINEL_ROLES,
  resolve(role: string | undefined, section: ControleIbcSection): ControleIbcAccess {
    const visible = filterIbcPageTabs(TABS, role);
    if (visible.length === 0) return { status: "denied" };
    if (visible.some((tab) => tab.id === section)) return { status: "ok" };
    return { status: "redirect", to: visible[0].to };
  },
};
