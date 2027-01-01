import { Link, useLocation } from "react-router";
import { cn } from "@/lib/utils.js";
import { isActiveItem, NAV_ITEMS } from "./NavItems.js";

/** The phone's tab bar; a pill and a heavier label mark the open section (UI.md 3.1, 4.9). */
export function BottomNav() {
  const { pathname } = useLocation();

  return (
    <nav
      aria-label="Main navigation"
      className="fixed inset-x-0 bottom-0 z-30 flex items-stretch border-t border-border bg-surface pb-safe shadow-tab-bar"
    >
      {NAV_ITEMS.map((item) => {
        const active = isActiveItem(item, pathname);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            to={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-w-0 flex-1 flex-col items-center gap-0.5 px-1 py-2 text-caption",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary",
              active ? "font-medium text-primary" : "text-text-muted",
            )}
          >
            <span
              className={cn(
                "flex h-8 w-full max-w-14 items-center justify-center rounded-full transition-colors",
                active && "bg-primary-soft",
              )}
            >
              <Icon className="icon-nav max-h-7 max-w-7" aria-hidden />
            </span>
            {/* Five labels must fit side by side, so they stop growing at 14px (UI.md 8). */}
            <span className="text-[length:min(0.75rem,14px)]">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
