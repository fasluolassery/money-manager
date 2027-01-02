import { Plus } from "lucide-react";
import type { ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import { AddButton } from "@/components/AddButton.js";
import { PageFrame } from "@/components/PageFrame.js";
import { Button } from "@/components/ui/button.js";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs.js";
import { useBottomSlot } from "@/lib/bottom-slot.js";
import { cn } from "@/lib/utils.js";
import { PLAN_TABS } from "./NavItems.js";

/** Bills, Goals or Lending. In the bottom part it is as wide as the page, with the open one light. */
function PlanSwitch({ inBottomPart }: { inBottomPart: boolean }) {
  return (
    <TabsList className={inBottomPart ? "grow" : "self-start"}>
      {PLAN_TABS.map((tab) => (
        <TabsTrigger
          key={tab.href}
          value={tab.value}
          className={cn(
            inBottomPart &&
              "grow data-[state=active]:bg-text data-[state=active]:text-background data-[state=active]:shadow-none",
          )}
        >
          {tab.label}
        </TabsTrigger>
      ))}
    </TabsList>
  );
}

/**
 * The three Plan lists: the title, then the open tab's panel holding its list, with New and Add as
 * the page's actions. The switch is above them on phones, and under the title on laptops (UI.md
 * 3.5). The panel's own controls take the focus, never the panel. Switching tabs replaces the
 * page, so Back leaves Plan (FR-12.1).
 */
export function PlanLayout({ onNew, children }: { onNew: () => void; children: ReactNode }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const onPhone = useBottomSlot() !== null;
  const [, , segment = "bills"] = pathname.split("/");
  const newButton = (
    <Button variant="secondary" className="max-md:h-12 max-md:flex-1" onClick={onNew}>
      <Plus aria-hidden className="icon-content" />
      New
    </Button>
  );
  return (
    <Tabs value={segment} onValueChange={(v) => navigate(`/plan/${v}`, { replace: true })}>
      <PageFrame
        title="Plan"
        actions={
          onPhone ? (
            // Side by side on a phone held sideways, where height is scarce.
            <div className="flex min-w-0 grow flex-col gap-3 [@media(max-height:30rem)]:flex-row [@media(max-height:30rem)]:items-center">
              <PlanSwitch inBottomPart />
              <div className="flex grow items-center gap-3">
                {newButton}
                <AddButton size="round" />
              </div>
            </div>
          ) : (
            newButton
          )
        }
      >
        {!onPhone && <PlanSwitch inBottomPart={false} />}
        <TabsContent value={segment} tabIndex={-1} className="mt-0 flex flex-col gap-4 md:gap-6">
          {children}
        </TabsContent>
      </PageFrame>
    </Tabs>
  );
}
