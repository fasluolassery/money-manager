import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DateField } from "./DateField.js";
import { DeadlineField } from "./DeadlineField.js";

// Far from the device's date, as if the profile's timezone were on another day.
const TODAY = new Date(2025, 5, 18);

describe("the calendar in the date fields", () => {
  it("[FR-9.8] marks the given today, not the device's, in DateField", async () => {
    render(<DateField label="Date" value={undefined} onChange={vi.fn()} today={TODAY} />);
    await userEvent.click(screen.getByRole("button", { name: "Pick a date" }));
    expect(screen.getByRole("button", { name: /^Today, / }).textContent).toBe("18");
  });

  it("[FR-9.8] marks today, not the earliest day, in DeadlineField", async () => {
    render(
      <DeadlineField
        label="Due date"
        value={undefined}
        onChange={vi.fn()}
        today={TODAY}
        earliest={new Date(2025, 5, 10)}
        formatDate={String}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Optional" }));
    expect(screen.getByRole("button", { name: /^Today, / }).textContent).toBe("18");
    const day = (name: RegExp) => screen.getByRole<HTMLButtonElement>("button", { name });
    expect(day(/June 9th/).disabled).toBe(true);
    expect(day(/June 10th/).disabled).toBe(false);
  });
});
