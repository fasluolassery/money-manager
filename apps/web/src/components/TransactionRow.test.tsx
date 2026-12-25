import type { TransactionResponse } from "@money-manager/shared";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TransactionRow } from "./TransactionRow.js";

const food = { name: "Food", icon: "burger", colour: "orange" } as const;
const lunch = { payee: null, note: null, amount: 7000, type: "expense" } as TransactionResponse;

describe("TransactionRow", () => {
  it("[FR-4.1] names the category once when there is no payee", () => {
    render(<TransactionRow transaction={lunch} category={food} dateLabel="Today" />);
    expect(screen.getAllByText(/Food/)).toHaveLength(1);
    expect(screen.getByText("Today")).toBeDefined();
  });

  it("[FR-4.1] puts the category under the payee", () => {
    const paid = { ...lunch, payee: "Cafe" };
    render(<TransactionRow transaction={paid} category={food} dateLabel="Today" />);
    expect(screen.getByText("Cafe")).toBeDefined();
    expect(screen.getByText("Today · Food")).toBeDefined();
  });
});
