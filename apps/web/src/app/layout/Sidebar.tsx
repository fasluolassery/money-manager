import { PanelLeft, Plus } from "lucide-react";
import { m, useReducedMotion } from "motion/react";
import { Fragment } from "react";
import { Link, useLocation } from "react-router";
import { Button } from "@/components/ui/button.js";
import { useOpenAddTransaction } from "@/lib/add-transaction.js";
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
          ? "bg-surface-muted text-text"
          : "text-text-muted hover:bg-surface-muted/60 hover:text-text",
      )}
    >
      <Icon className="icon-sidebar shrink-0" aria-hidden />
      <span className={cn("transition-opacity", collapsed && "opacity-0")}>{item.label}</span>
    </Link>
  );
}

/** Add, always in reach on a laptop (FR-12.2); only its plus shows while the sidebar is folded. */
function SidebarAdd({ collapsed }: { collapsed: boolean }) {
  const openAdd = useOpenAddTransaction();
  return (
    <Button
      onClick={openAdd}
      title={collapsed ? "Add expense" : undefined}
      className="w-full justify-start gap-3 overflow-hidden px-2.5"
    >
      <Plus className="icon-sidebar shrink-0" aria-hidden />
      <span className={cn("transition-opacity", collapsed && "opacity-0")}>Add expense</span>
    </Button>
  );
}

/** The laptop's dark part: the sections, Add, and Settings at the bottom; it folds (UI.md 3.8). */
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
      className="flex shrink-0 flex-col overflow-hidden whitespace-nowrap pl-safe on-panel"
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
          <Fragment key={item.href}>
            {item.href === "/settings" && (
              <li className="mt-3 mb-auto">
                <SidebarAdd collapsed={collapsed} />
              </li>
            )}
            <li>
              <SidebarLink
                item={item}
                active={isActiveItem(item, pathname)}
                collapsed={collapsed}
              />
            </li>
          </Fragment>
        ))}
      </ul>
    </m.nav>
  );
}
