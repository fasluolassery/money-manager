import { Plus } from "lucide-react";
import type { ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import { PageHeader } from "@/components/PageHeader.js";
import { Button } from "@/components/ui/button.js";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs.js";
import { PLAN_TABS } from "./NavItems.js";

/**
 * The three Plan lists: the title with New beside it, then the tabs, then the open tab's panel
 * holding its list (UI.md 3.5). The panel's own controls take the focus, never the panel.
 */
export function PlanLayout({ onNew, children }: { onNew: () => void; children: ReactNode }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [, , segment = "bills"] = pathname.split("/");
  return (
    <Tabs
      className="flex flex-col gap-4 md:gap-6"
      value={segment}
      onValueChange={(v) => navigate(`/plan/${v}`)}
    >
      <div className="flex flex-col gap-3">
        <PageHeader title="Plan">
          <Button variant="secondary" onClick={onNew}>
            <Plus aria-hidden className="icon-content" />
            New
          </Button>
        </PageHeader>
        <TabsList className="self-start">
          {PLAN_TABS.map((tab) => (
            <TabsTrigger key={tab.href} value={tab.value}>
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      <TabsContent value={segment} tabIndex={-1} className="mt-0 flex flex-col gap-4 md:gap-6">
        {children}
      </TabsContent>
    </Tabs>
  );
}
