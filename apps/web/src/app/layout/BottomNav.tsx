import { Link, useLocation } from "react-router";
import { cn } from "@/lib/utils.js";
import { NAV_ITEMS } from "./NavItems.js";

function isActive(href: string, matchPrefix: string, pathname: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname.startsWith(matchPrefix);
}

export function BottomNav() {
  const { pathname } = useLocation();

  return (
    <nav
      aria-label="Main navigation"
      className="fixed inset-x-0 bottom-0 z-30 flex items-stretch border-t border-border bg-background pb-safe"
    >
      {NAV_ITEMS.map((item) => {
        const active = isActive(item.href, item.matchPrefix, pathname);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            to={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-w-0 flex-1 flex-col items-center gap-1 px-1 py-2 text-caption",
              active ? "text-primary" : "text-text-muted",
            )}
          >
            <Icon className="icon-nav max-h-7 max-w-7" aria-hidden />
            {/* Five labels must fit side by side, so they stop growing at 14px (UI.md 8). */}
            <span className="text-[length:min(0.75rem,14px)]">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
