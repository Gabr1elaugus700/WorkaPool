import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import type { NavItem } from "./navItems";

type MobileBottomNavProps = {
  items: NavItem[];
  isActive: (path: string) => boolean;
};

export function MobileBottomNav({ items, isActive }: MobileBottomNavProps) {
  if (items.length === 0) {
    return null;
  }

  const activeSection = items.find((item) => (item.submenu?.length ?? 0) > 0 && isActive(item.to));

  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-card px-2 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-2 md:hidden"
    >
      {activeSection?.submenu ? (
        <ul aria-label={activeSection.label} className="mb-1 flex gap-1 overflow-x-auto">
          {activeSection.submenu.map((child) => {
            const childActive = isActive(child.to);
            return (
              <li key={child.to} className="shrink-0">
                <Link
                  to={child.to}
                  aria-current={childActive ? "page" : undefined}
                  className={cn(
                    "inline-flex h-8 items-center rounded-md px-2.5 text-xs transition-colors duration-150",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    childActive
                      ? "bg-primary/10 font-semibold text-primary"
                      : "font-medium text-muted-foreground hover:bg-accent hover:text-foreground",
                  )}
                >
                  {child.label}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
      <ul className="flex justify-around">
        {items.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.to);
          return (
            <li key={item.to} className="min-w-0 flex-1">
              <Link
                to={item.to}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-12 flex-col items-center justify-center gap-1 rounded-md px-0.5 transition-colors duration-150",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active ? "text-primary" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span
                  className={cn(
                    "max-w-full text-center text-xs leading-tight",
                    active ? "font-semibold" : "font-medium",
                  )}
                >
                  {item.mobileLabel ?? item.label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
