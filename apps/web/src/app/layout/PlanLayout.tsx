import { Plus } from "lucide-react";
import type { ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import { AddButton } from "@/components/AddButton.js";
import { PageFrame } from "@/components/PageFrame.js";
import { Button } from "@/components/ui/button.js";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs.js";
import { PLAN_TABS } from "./NavItems.js";

/**
 * The three Plan lists: the title, the tabs, then the open tab's panel holding its list, with New
 * and Add as the page's actions (UI.md 3.5). The panel's own controls take the focus, never the
 * panel. Switching tabs replaces the page, so Back leaves Plan (FR-12.1).
 */
export function PlanLayout({ onNew, children }: { onNew: () => void; children: ReactNode }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [, , segment = "bills"] = pathname.split("/");
  return (
    <PageFrame
      title="Plan"
      actions={
        <>
          <Button variant="secondary" className="max-md:h-12 max-md:flex-1" onClick={onNew}>
            <Plus aria-hidden className="icon-content" />
            New
          </Button>
          <AddButton size="round" />
        </>
      }
    >
      <Tabs
        className="flex flex-col gap-4 md:gap-6"
        value={segment}
        onValueChange={(v) => navigate(`/plan/${v}`, { replace: true })}
      >
        <TabsList className="self-start">
          {PLAN_TABS.map((tab) => (
            <TabsTrigger key={tab.href} value={tab.value}>
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value={segment} tabIndex={-1} className="mt-0 flex flex-col gap-4 md:gap-6">
          {children}
        </TabsContent>
      </Tabs>
    </PageFrame>
  );
}
