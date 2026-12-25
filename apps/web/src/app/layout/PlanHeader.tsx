import { Plus } from "lucide-react";
import { useLocation, useNavigate } from "react-router";
import { PageHeader } from "@/components/PageHeader.js";
import { Button } from "@/components/ui/button.js";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs.js";
import { PLAN_TABS } from "./NavItems.js";

/** The top of the three Plan lists: the title with New beside it, then the tabs (UI.md 3.5). */
export function PlanHeader({ onNew }: { onNew: () => void }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [, , segment = "bills"] = pathname.split("/");
  return (
    <div className="flex flex-col gap-3">
      <PageHeader title="Plan">
        <Button variant="secondary" onClick={onNew}>
          <Plus aria-hidden className="icon-content" />
          New
        </Button>
      </PageHeader>
      <Tabs value={segment} onValueChange={(v) => navigate(`/plan/${v}`)}>
        <TabsList>
          {PLAN_TABS.map((tab) => (
            <TabsTrigger key={tab.href} value={tab.value}>
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
    </div>
  );
}
