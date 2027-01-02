// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PayeeField } from "./PayeeField.js";

let requested: string[];

// jsdom has neither; the suggestion list (cmdk) uses both.
class NoopResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  requested = [];
  vi.stubGlobal("ResizeObserver", NoopResizeObserver);
  Element.prototype.scrollIntoView ??= () => undefined;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      requested.push(url);
      const q = new URL(url, "http://localhost").searchParams.get("q") ?? "";
      const payees = ["Swiggy", "Swiss Bakery"].filter((p) =>
        p.toLowerCase().startsWith(q.toLowerCase()),
      );
      return { ok: true, status: 200, json: async () => ({ success: true, data: { payees } }) };
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function Harness() {
  const [value, setValue] = useState("");
  return <PayeeField label="Payee" value={value} onChange={setValue} />;
}

function renderField() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <Harness />
    </QueryClientProvider>,
  );
  return screen.getByRole("combobox", { name: "Payee" }) as HTMLInputElement;
}

describe("PayeeField", () => {
  it("[FR-4.13] typing 'sw' suggests payees used before, and a tap fills the field", async () => {
    const field = renderField();
    await userEvent.type(field, "sw");

    await userEvent.click(await screen.findByRole("option", { name: "Swiggy" }));

    expect(field.value).toBe("Swiggy");
    expect(requested.some((url) => url.endsWith("/transactions/payees?q=sw"))).toBe(true);
  });

  it("[FR-4.13] asks for nothing while the field is empty and caps the length", async () => {
    const field = renderField();
    await userEvent.click(field);

    expect(requested).toEqual([]);
    expect(screen.queryByRole("option")).toBeNull();
    expect(field.maxLength).toBe(100);
  });

  it("[FR-4.13] keeps the list closed when nothing was used before", async () => {
    const field = renderField();
    await userEvent.type(field, "zz");

    await vi.waitFor(() => expect(requested.length).toBeGreaterThan(0));
    expect(screen.queryByRole("option")).toBeNull();
    expect(screen.queryByText("No results.")).toBeNull();
  });
});
