import { Link, useLocation } from "react-router";
import { cn } from "@/lib/utils.js";
import { isActiveItem, NAV_ITEMS } from "./NavItems.js";

/** The laptop's navigation: the name, the daily sections, and Settings at the bottom (UI.md 3.8). */
export function Sidebar() {
  const { pathname } = useLocation();

  return (
    <nav
      aria-label="Main navigation"
      className="flex w-56 flex-col border-r border-border bg-surface pl-safe"
    >
      <span className="mb-2 flex h-14 items-center gap-2 px-5 text-heading text-text">
        <img src="/icon.svg" alt="" width={24} height={24} className="size-6" />
        Outgo
      </span>
      <ul className="flex flex-1 flex-col gap-1 px-2 pb-3">
        {NAV_ITEMS.map((item) => {
          const active = isActiveItem(item, pathname);
          const Icon = item.icon;
          return (
            <li key={item.href} className="last:mt-auto">
              <Link
                to={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-3 rounded-md px-3 py-2 text-label",
                  active
                    ? "bg-primary-soft text-primary"
                    : "text-text-muted hover:bg-surface-muted",
                )}
              >
                <Icon className="icon-content shrink-0" aria-hidden />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
