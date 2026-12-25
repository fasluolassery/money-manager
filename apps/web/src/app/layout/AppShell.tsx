import { Plus } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { useLocation, useMatches, useOutlet } from "react-router";
import { OfflineBanner } from "@/components/OfflineBanner.js";
import { Button } from "@/components/ui/button.js";
import { AddTransactionContext } from "@/lib/add-transaction.js";
import { detailSlideIn, tabCrossFade } from "@/lib/motion.js";
import { useMediaQuery } from "@/lib/use-media-query.js";
import { AddTransactionDrawer, preloadAddTransactionForm } from "./AddTransactionDrawer.js";
import { BottomNav } from "./BottomNav.js";
import { Sidebar } from "./Sidebar.js";
import { TopBar } from "./TopBar.js";

/**
 * The page as it was when its wrapper mounted. A leaving page keeps showing itself while it fades
 * out; a live `<Outlet />` there would draw the next page a second time, under the first, where a
 * tap could open a sheet that vanishes when the leaving copy is removed.
 */
function FrozenOutlet() {
  const outlet = useOutlet();
  const [frozen] = useState(outlet);
  return frozen;
}

function AnimatedOutlet() {
  const location = useLocation();
  const matches = useMatches();
  const isDetail = matches.some((m) => Object.keys(m.params).length > 0);
  const variants = isDetail ? detailSlideIn : tabCrossFade;

  return (
    <AnimatePresence mode="wait">
      <m.div
        key={location.pathname}
        variants={variants}
        initial="hidden"
        animate="visible"
        exit="exit"
        className="h-full"
      >
        <FrozenOutlet />
      </m.div>
    </AnimatePresence>
  );
}

export function AppShell() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const openAdd = useCallback(() => setDrawerOpen(true), []);
  useEffect(preloadAddTransactionForm, []);
  return (
    <AddTransactionContext.Provider value={openAdd}>
      <ShellLayout openAdd={openAdd} />
      <AddTransactionDrawer open={drawerOpen} onOpenChange={setDrawerOpen} />
    </AddTransactionContext.Provider>
  );
}

function ShellLayout({ openAdd }: { openAdd: () => void }) {
  const isDesktop = useMediaQuery("(min-width: 768px)");

  if (isDesktop) {
    return (
      <div className="flex h-dvh overflow-hidden">
        <Sidebar />
        <div className="flex flex-1 flex-col overflow-hidden">
          <TopBar onAdd={openAdd} />
          <OfflineBanner />
          <main className="flex-1 overflow-y-auto">
            <div className="mx-auto w-full max-w-[1120px] px-4 py-6">
              <AnimatedOutlet />
            </div>
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <OfflineBanner />
      {/* The Add button's offset (5rem) and height (3.5rem), so the page's end scrolls clear of it */}
      <main className="flex-1 overflow-y-auto pb-[calc(8.5rem_+_env(safe-area-inset-bottom,0px))]">
        <div className="mx-auto w-full max-w-[1120px] px-4 py-4">
          <AnimatedOutlet />
        </div>
      </main>
      <BottomNav />
      {/* safe-area-inset-bottom so the FAB clears the iOS home indicator */}
      <Button
        variant="fab"
        size="icon"
        aria-label="Add transaction"
        onClick={openAdd}
        className="fixed right-4 z-10 bottom-[calc(5rem_+_env(safe-area-inset-bottom,0px))]"
      >
        <Plus className="icon-nav" aria-hidden />
      </Button>
    </div>
  );
}
