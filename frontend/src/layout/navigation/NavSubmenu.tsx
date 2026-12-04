import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent } from "react";
import { ChevronDown } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import type { NavItem } from "./navItems";

type NavSubmenuProps = {
  item: NavItem;
  isActive: (path: string) => boolean;
};

const CLOSE_DELAY_MS = 120;

function submenuDomId(path: string): string {
  const slug = path.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "");
  return `nav-submenu-${slug}`;
}

export function NavSubmenu({ item, isActive }: NavSubmenuProps) {
  const submenu = item.submenu ?? [];
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ignoreNextFocusOpen = useRef(false);
  const parentActive = isActive(item.to);
  const Icon = item.icon;
  const menuId = submenuDomId(item.to);

  useEffect(() => {
    return () => {
      if (closeTimer.current !== null) clearTimeout(closeTimer.current);
    };
  }, []);

  function cancelClose() {
    if (closeTimer.current === null) return;
    clearTimeout(closeTimer.current);
    closeTimer.current = null;
  }

  function show() {
    cancelClose();
    setOpen(true);
  }

  function hideNow() {
    cancelClose();
    setOpen(false);
  }

  function hideSoon() {
    const root = rootRef.current;
    if (root?.contains(document.activeElement)) return;
    cancelClose();
    closeTimer.current = setTimeout(() => setOpen(false), CLOSE_DELAY_MS);
  }

  function onFocus() {
    if (ignoreNextFocusOpen.current) {
      ignoreNextFocusOpen.current = false;
      return;
    }
    show();
  }

  function onBlur(event: FocusEvent<HTMLDivElement>) {
    if (!event.currentTarget.contains(event.relatedTarget)) hideNow();
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Escape" || !open) return;
    event.preventDefault();
    hideNow();
    const trigger = rootRef.current?.querySelector("a");
    if (!(trigger instanceof HTMLAnchorElement) || document.activeElement === trigger) return;
    ignoreNextFocusOpen.current = true;
    trigger.focus();
  }

  return (
    <div
      ref={rootRef}
      className="relative"
      onMouseEnter={show}
      onMouseLeave={hideSoon}
      onFocus={onFocus}
      onBlur={onBlur}
      onKeyDown={onKeyDown}
    >
      <Link
        to={item.to}
        aria-current={parentActive ? "page" : undefined}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        className={cn(
          "relative inline-flex h-9 items-center gap-2 rounded-md px-3 text-sm font-medium transition-colors duration-150",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-primary",
          parentActive || open
            ? "bg-primary-foreground/15 text-primary-foreground"
            : "text-primary-foreground/80 hover:bg-primary-foreground/10 hover:text-primary-foreground",
        )}
      >
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{item.label}</span>
        <ChevronDown className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
        {parentActive ? (
          <span
            aria-hidden="true"
            className="absolute inset-x-3 -bottom-[10px] h-0.5 rounded-full bg-primary-foreground"
          />
        ) : null}
      </Link>

      <div className={cn("absolute left-0 top-full z-50 pt-3.5", open ? "visible" : "invisible pointer-events-none")}>
        <ul
          id={menuId}
          role="menu"
          aria-label={item.label}
          aria-hidden={!open}
          className="min-w-56 rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
        >
          {submenu.map((child) => {
            const active = isActive(child.to);
            const ChildIcon = child.icon;
            return (
              <li key={child.to} role="none">
                <Link
                  role="menuitem"
                  to={child.to}
                  tabIndex={open ? 0 : -1}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none transition-colors duration-150",
                    "hover:bg-accent hover:text-accent-foreground",
                    "focus-visible:bg-accent focus-visible:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                    active ? "bg-accent font-semibold text-foreground" : "text-foreground",
                  )}
                >
                  {ChildIcon ? (
                    <ChildIcon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  ) : null}
                  {child.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
