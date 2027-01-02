import type { HomeResponse } from "@money-manager/shared";
import { useLayoutEffect, useRef } from "react";
import { SegmentedControl } from "@/components/SegmentedControl.js";
import { Card } from "@/components/ui/card.js";
import { PERIOD_KEYS, PERIOD_NAMES, type PeriodKey } from "@/features/home/periods.js";
import { useMediaQuery } from "@/lib/use-media-query.js";
import { useOutOfView } from "@/lib/use-out-of-view.js";
import { cn } from "@/lib/utils.js";
import { PeriodFigures } from "./PeriodFigures.js";

interface PeriodCardProps {
  home: HomeResponse;
  period: PeriodKey;
  onChange: (period: PeriodKey) => void;
  /** Told when the card scrolls out of view on a phone, and when it returns. */
  onOutOfView: (outOfView: boolean) => void;
}

const LAST_PAGE = PERIOD_KEYS.length - 1;

/** How far the swipe card can scroll; its pages are spread evenly over that. */
const scrollRange = (scroller: HTMLElement) => scroller.scrollWidth - scroller.clientWidth;

function PeriodDots({
  period,
  onChoose,
}: Pick<PeriodCardProps, "period"> & {
  onChoose: (period: PeriodKey) => void;
}) {
  return (
    <div className="-my-2 flex justify-center">
      {PERIOD_KEYS.map((key) => (
        <button
          key={key}
          type="button"
          aria-label={PERIOD_NAMES[key]}
          aria-pressed={key === period}
          onClick={() => onChoose(key)}
          className="flex size-11 items-center justify-center rounded-full"
        >
          <span
            aria-hidden
            className={cn(
              "size-2 rounded-full",
              key === period ? "bg-primary" : "bg-text-muted/50",
            )}
          />
        </button>
      ))}
    </div>
  );
}

/** The browser's own sideways scrolling, one page per period; where it rests is the choice. */
function SwipeCard({ home, period, onChange, onOutOfView }: PeriodCardProps) {
  const scroller = useRef<HTMLFieldSetElement>(null);
  const openedOn = useRef(period);
  useOutOfView(scroller, onOutOfView);

  useLayoutEffect(() => {
    const element = scroller.current;
    if (element === null) return;
    element.scrollLeft = (scrollRange(element) * PERIOD_KEYS.indexOf(openedOn.current)) / LAST_PAGE;
  }, []);

  function followScroll(element: HTMLElement) {
    const page = Math.round((element.scrollLeft / scrollRange(element)) * LAST_PAGE);
    const next = PERIOD_KEYS[page];
    if (next !== undefined && next !== period) onChange(next);
  }

  function scrollTo(key: PeriodKey) {
    const element = scroller.current;
    if (element === null) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    element.scrollTo({
      left: (scrollRange(element) * PERIOD_KEYS.indexOf(key)) / LAST_PAGE,
      behavior: reduced ? "auto" : "smooth",
    });
  }

  return (
    <div className="flex flex-col">
      <fieldset
        ref={scroller}
        aria-label="Period"
        onScroll={(event) => followScroll(event.currentTarget)}
        className="-mx-4 flex min-w-0 snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain px-7 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {PERIOD_KEYS.map((key) => (
          <Card
            key={key}
            inert={key !== period}
            className="relative w-full shrink-0 snap-center px-4 py-5"
          >
            <PeriodFigures home={home} period={key} />
          </Card>
        ))}
      </fieldset>
      <PeriodDots period={period} onChoose={scrollTo} />
    </div>
  );
}

const SWITCH_OPTIONS = [
  { value: "month", label: "Month" },
  { value: "week", label: "Week" },
  { value: "day", label: "Day" },
] satisfies { value: PeriodKey; label: string }[];

function SwitchCard({ home, period, onChange }: PeriodCardProps) {
  return (
    <Card className="relative flex flex-col gap-4 p-5">
      <SegmentedControl
        label="Period"
        hideLabel
        options={SWITCH_OPTIONS}
        value={period}
        onChange={(value) => onChange(value as PeriodKey)}
        // Above the month's link, which covers the card.
        className="z-10 w-full max-w-72 self-center"
      />
      {/* Each period is its own, so choosing one doesn't count from the last one's amount. */}
      <PeriodFigures key={period} home={home} period={period} />
    </Card>
  );
}

/**
 * Home's main card (FR-12.3, UI.md 3.1): spending this month, this week and today. Phones swipe
 * between them or press a dot; laptops have a switch.
 */
export function PeriodCard(props: PeriodCardProps) {
  const isLaptop = useMediaQuery("(min-width: 768px)");
  return (
    <section aria-label="Spending">
      {isLaptop ? <SwitchCard {...props} /> : <SwipeCard {...props} />}
    </section>
  );
}
