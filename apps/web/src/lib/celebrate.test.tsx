// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import { LazyMotion } from "motion/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const toast = vi.hoisted(() => ({ success: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

// Counts how often canvas-confetti is fetched, and what each burst sees.
const confetti = vi.hoisted(() => ({ loads: 0, bursts: [] as { canvas: HTMLCanvasElement }[] }));
vi.mock("canvas-confetti", () => {
  confetti.loads += 1;
  return {
    default: {
      create: (canvas: HTMLCanvasElement) => async () => {
        confetti.bursts.push({ canvas });
        expect(document.body.contains(canvas)).toBe(true);
      },
    },
  };
});

const { celebrate } = await import("./celebrate.js");

function reduceMotion(reduce: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduce && query.includes("reduce"),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

/** Renders the icon a toast was given, to see whether its check mark animates. */
async function iconOf(call: number) {
  const icon = toast.success.mock.calls[call]?.[1]?.icon;
  const { features } = await import("./motion-features.js");
  render(<LazyMotion features={features}>{icon}</LazyMotion>);
  return document.querySelector("svg");
}

beforeEach(() => {
  reduceMotion(false);
  window.matchMedia = globalThis.matchMedia;
});

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

describe("celebrate", () => {
  it("a small celebration draws a check mark in the toast, without fetching confetti", async () => {
    celebrate("small", "Electricity paid", { duration: 6000 });

    expect(toast.success).toHaveBeenCalledWith(
      "Electricity paid",
      expect.objectContaining({ duration: 6000 }),
    );
    expect((await iconOf(0))?.dataset.animated).toBe("true");
    expect(confetti.loads).toBe(0);
  });

  it("a big celebration fetches confetti on first use, bursts on a canvas taps pass through, then shows the message", async () => {
    celebrate("big", "Goa trip complete!");

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Goa trip complete!", expect.anything()),
    );
    expect(confetti.loads).toBe(1);
    const [{ canvas }] = confetti.bursts as [{ canvas: HTMLCanvasElement }];
    expect(canvas.classList.contains("pointer-events-none")).toBe(true);
    expect(canvas.getAttribute("aria-hidden")).toBe("true");
    expect(document.body.contains(canvas)).toBe(false);
  });

  it("with reduce motion there's no confetti and the check mark is still", async () => {
    reduceMotion(true);
    window.matchMedia = globalThis.matchMedia;
    const bursts = confetti.bursts.length;

    celebrate("big", "All settled with Rahul");
    celebrate("small", "Electricity paid");

    expect(confetti.bursts.length).toBe(bursts);
    expect((await iconOf(0))?.dataset.animated).toBe("false");
    document.body.innerHTML = "";
    expect((await iconOf(1))?.dataset.animated).toBe("false");
  });
});

describe("celebrate announcement", () => {
  it("the message is a toast, which the toaster announces to screen readers", async () => {
    vi.doUnmock("sonner");
    vi.resetModules();
    const { Toaster } = await import("@/components/Toaster.js");
    const fresh = await import("./celebrate.js");
    render(<Toaster />);

    fresh.celebrate("small", "Electricity paid");

    const message = await screen.findByText("Electricity paid");
    expect(message.closest("[aria-live]")?.getAttribute("aria-live")).toBe("polite");
  });
});
