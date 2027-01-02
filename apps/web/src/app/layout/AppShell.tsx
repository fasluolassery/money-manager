import { AnimatePresence, m } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { useLocation, useMatches, useOutlet } from "react-router";
import { OfflineBanner } from "@/components/OfflineBanner.js";
import { preloadAddTransactionForm } from "@/features/transactions/components/TransactionFormOnDemand.js";
import { AddTransactionContext } from "@/lib/add-transaction.js";
import { useBackClosesTopLayer } from "@/lib/close-on-back.js";
import { detailSlideIn, tabCrossFade } from "@/lib/motion.js";
import { useHideOnScroll } from "@/lib/use-hide-on-scroll.js";
import { useMediaQuery } from "@/lib/use-media-query.js";
import { AddTransactionDrawer } from "./AddTransactionDrawer.js";
import { BottomNav } from "./BottomNav.js";
import { FloatingAddButton } from "./FloatingAddButton.js";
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

/** React Router's key for the address the app was opened at. */
const FIRST_LOCATION_KEY = "default";

function AnimatedOutlet() {
  const location = useLocation();
  const matches = useMatches();
  // Nothing to fade from, and a hidden page would wait for the animation code (DESIGN 8.10).
  const isFirstPage = location.key === FIRST_LOCATION_KEY;
  const isDetail = matches.some((m) => Object.keys(m.params).length > 0);
  const variants = isDetail ? detailSlideIn : tabCrossFade;

  return (
    <AnimatePresence mode="wait">
      <m.div
        key={location.pathname}
        variants={variants}
        initial={isFirstPage ? false : "hidden"}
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
  const add = useHideOnScroll(useLocation().pathname);
  useBackClosesTopLayer();

  if (isDesktop) {
    return (
      <div className="flex h-dvh overflow-hidden">
        <Sidebar />
        <div className="flex flex-1 flex-col overflow-hidden">
          <TopBar onAdd={openAdd} />
          <OfflineBanner />
          {/* The scrollbar's space is always kept, so pages don't shift sideways when it appears. */}
          <main className="flex-1 overflow-y-auto [scrollbar-gutter:stable]">
            <div className="mx-auto w-full max-w-[1120px] px-6 pt-2 pb-10">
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
      {/* The Add button's offset (5.25rem) and height (3.5rem), so the page's end scrolls clear of it.
          From 560px, a phone held sideways, the page is short, so its content stops beside the button. */}
      <main
        onScroll={add.onScroll}
        className="flex-1 overflow-y-auto min-[560px]:pr-16 pb-[calc(8.75rem_+_env(safe-area-inset-bottom,0px))]"
      >
        <div className="mx-auto w-full max-w-[1120px] px-4 py-4">
          <AnimatedOutlet />
        </div>
      </main>
      <BottomNav />
      <FloatingAddButton onAdd={openAdd} hidden={add.hidden} onShow={add.show} />
    </div>
  );
}
