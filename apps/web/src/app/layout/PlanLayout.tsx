import { Outlet, useLocation, useNavigate } from "react-router";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs.js";
import { PLAN_TABS } from "./NavItems.js";

export function PlanLayout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [, , segment = "bills", recordId] = pathname.split("/");

  // A record's own screen has Back and its name instead (UI.md 3.6).
  if (recordId !== undefined) return <Outlet />;

  return (
    <Tabs value={segment} onValueChange={(v) => navigate(`/plan/${v}`)}>
      <h1 className="mb-3 text-title text-text">Plan</h1>
      <TabsList className="mb-4">
        {PLAN_TABS.map((tab) => (
          <TabsTrigger key={tab.href} value={tab.value}>
            {tab.label}
          </TabsTrigger>
        ))}
      </TabsList>
      <Outlet />
    </Tabs>
  );
}
