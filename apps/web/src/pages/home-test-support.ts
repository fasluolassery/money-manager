import type { CalendarDate, HomePeriod, HomeResponse, Paise } from "@money-manager/shared";
import { fireEvent, screen } from "@testing-library/react";
import { vi } from "vitest";

const date = (value: string) => value as CalendarDate;

/** One of Home's periods with nothing in it, except what a test sets (DESIGN 10.8). */
export function buildHomePeriod(overrides: Partial<Record<keyof HomePeriod, unknown>> = {}) {
  return {
    from: date("2026-11-24"),
    to: date("2026-11-24"),
    spent: 0 as Paise,
    bars: [],
    categories: [],
    otherSpent: 0 as Paise,
    recent: [],
    ...overrides,
  } as HomePeriod;
}

/** Home's three periods, all with the same newest transactions. */
export function buildHomePeriods(recent: unknown[]): HomeResponse["periods"] {
  const period = buildHomePeriod({ recent });
  return { month: period, week: period, day: period };
}

/** jsdom lays nothing out, so this gives the swipe card its width: three pages, 300px apart. */
export function layOutSwipeCard() {
  const scroller = screen.getByRole("group", { name: "Period" });
  Object.defineProperties(scroller, {
    clientWidth: { value: 320, configurable: true },
    scrollWidth: { value: 920, configurable: true },
  });
  const moveTo = (left: number) => {
    scroller.scrollLeft = left;
    fireEvent.scroll(scroller);
  };
  scroller.scrollTo = ((options: ScrollToOptions) =>
    moveTo(options.left ?? 0)) as typeof scroller.scrollTo;
  return { swipeTo: (page: 0 | 1 | 2) => moveTo(page * 300) };
}

/** Stands in for the browser's IntersectionObserver; the test says when something leaves view. */
export function stubIntersectionObserver() {
  let report: (isIntersecting: boolean) => void = () => undefined;
  class FakeObserver {
    constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
      report = (isIntersecting) => callback([{ isIntersecting }]);
    }
    observe() {}
    disconnect() {}
  }
  vi.stubGlobal("IntersectionObserver", FakeObserver);
  return { setInView: (inView: boolean) => report(inView) };
}
