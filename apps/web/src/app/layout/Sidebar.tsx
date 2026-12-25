import { PanelLeft } from "lucide-react";
import { m, useReducedMotion } from "motion/react";
import { Link, useLocation } from "react-router";
import { Button } from "@/components/ui/button.js";
import { sidebarFold } from "@/lib/motion.js";
import { useSidebarCollapsed } from "@/lib/use-sidebar-collapsed.js";
import { cn } from "@/lib/utils.js";
import { isActiveItem, NAV_ITEMS, type NavItem } from "./NavItems.js";

interface SidebarLinkProps {
  item: NavItem;
  active: boolean;
  collapsed: boolean;
}

function SidebarLink({ item, active, collapsed }: SidebarLinkProps) {
  const Icon = item.icon;
  return (
    <Link
      to={item.href}
      aria-current={active ? "page" : undefined}
      title={collapsed ? item.label : undefined}
      className={cn(
        // 36px rows with a 44px tap area (UI.md 4.3)
        "relative flex min-h-9 items-center gap-3 rounded-sm px-2.5 text-label transition-colors after:absolute after:inset-x-0 after:-inset-y-1",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary",
        active
          ? "bg-primary-soft text-primary"
          : "text-text-muted hover:bg-surface-muted/60 hover:text-text",
      )}
    >
      <Icon className="icon-sidebar shrink-0" aria-hidden />
      <span className={cn("transition-opacity", collapsed && "opacity-0")}>{item.label}</span>
    </Link>
  );
}

/** The laptop's navigation: folds to a strip of icons, with Settings at the bottom (UI.md 3.8). */
export function Sidebar() {
  const { pathname } = useLocation();
  const { collapsed, toggle } = useSidebarCollapsed();
  const reducedMotion = useReducedMotion();

  return (
    <m.nav
      aria-label="Main navigation"
      variants={sidebarFold}
      initial={false}
      animate={collapsed ? "collapsed" : "open"}
      {...(reducedMotion === true && { transition: { duration: 0 } })}
      className="flex shrink-0 flex-col overflow-hidden whitespace-nowrap border-r border-border bg-surface pl-safe"
    >
      <div className="mb-2 flex h-14 shrink-0 items-center px-1.5">
        {!collapsed && (
          <span className="flex flex-1 items-center gap-2 pl-2.5 text-heading text-text">
            <img src="/icon.svg" alt="" width={24} height={24} className="size-6" />
            Outgo
          </span>
        )}
        <Button
          variant="ghost"
          size="icon"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          onClick={toggle}
          className="shrink-0 text-text-muted"
        >
          <PanelLeft className="icon-sidebar" aria-hidden />
        </Button>
      </div>
      <ul className="flex flex-1 flex-col gap-1 px-2 pb-3">
        {NAV_ITEMS.map((item) => (
          <li key={item.href} className="last:mt-auto">
            <SidebarLink item={item} active={isActiveItem(item, pathname)} collapsed={collapsed} />
          </li>
        ))}
      </ul>
    </m.nav>
  );
}
