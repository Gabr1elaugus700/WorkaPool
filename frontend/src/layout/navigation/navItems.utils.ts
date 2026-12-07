import type { NavItem, NavItemGroup } from "./navItems";

function roleIsAllowed(allowedRoles: readonly string[] | undefined, role: string | undefined): boolean {
  if (!allowedRoles || allowedRoles.length === 0) {
    return true;
  }
  if (!role) {
    return false;
  }
  return allowedRoles.includes(role);
}

export function canSeeNavItem(item: NavItem, role: string | undefined): boolean {
  return roleIsAllowed(item.allowedRoles, role);
}

function withVisibleSubmenu(item: NavItem, role: string | undefined): NavItem {
  if (!item.submenu) {
    return item;
  }
  return {
    ...item,
    submenu: item.submenu.filter((child) => roleIsAllowed(child.allowedRoles, role)),
  };
}

export function filterNavItems(
  items: readonly NavItem[],
  role: string | undefined,
  group: NavItemGroup,
): NavItem[] {
  return items
    .filter((item) => item.group === group && canSeeNavItem(item, role))
    .map((item) => withVisibleSubmenu(item, role));
}

/** Início mais os atalhos. 7 cabe CRM, Perdidos, Cargas e as três superfícies do IBC. */
const MOBILE_NAV_LIMIT = 7;

export function selectMobileNavItems(
  mainItems: readonly NavItem[],
  adminItems: readonly NavItem[],
  home: NavItem,
): NavItem[] {
  return [home, ...mainItems, ...adminItems]
    .filter((item) => item.showOnMobile)
    .slice(0, MOBILE_NAV_LIMIT);
}

export function isNavPathActive(itemPath: string, pathname: string): boolean {
  if (itemPath === "/") {
    return pathname === "/";
  }
  const normalized = pathname.toLowerCase();
  const target = itemPath.toLowerCase();
  return normalized === target || normalized.startsWith(`${target}/`);
}
