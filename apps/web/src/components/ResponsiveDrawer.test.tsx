// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ResponsiveDrawer } from "./ResponsiveDrawer.js";
import { SheetSubmit } from "./SheetSubmit.js";

function screenIs(size: "phone" | "laptop") {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      matches: size === "laptop",
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

function Form() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        New bill
      </button>
      <ResponsiveDrawer open={open} onOpenChange={setOpen} title="New bill">
        <form>
          <SheetSubmit busy={false} remove={{ label: "Delete", onClick: () => setOpen(false) }}>
            Save
          </SheetSubmit>
        </form>
      </ResponsiveDrawer>
    </>
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ResponsiveDrawer", () => {
  it("[FR-3.2] on a phone a form is a page with its title and a Back button", async () => {
    screenIs("phone");
    render(<Form />);
    await userEvent.click(screen.getByRole("button", { name: "New bill" }));
    const page = screen.getByRole("dialog", { name: "New bill" });
    expect(page.querySelector("h2")?.textContent).toBe("New bill");
    expect(screen.queryByRole("button", { name: "Close" })).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "New bill" }));
  });

  it("[FR-3.4] on a laptop a form is a window with a Close button", async () => {
    screenIs("laptop");
    render(<Form />);
    await userEvent.click(screen.getByRole("button", { name: "New bill" }));
    expect(screen.getByRole("dialog", { name: "New bill" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("Delete comes after the main button", async () => {
    screenIs("phone");
    render(<Form />);
    await userEvent.click(screen.getByRole("button", { name: "New bill" }));
    const names = screen.getAllByRole("button").map((button) => button.textContent);
    expect(names.indexOf("Delete")).toBe(names.indexOf("Save") + 1);
  });
});
