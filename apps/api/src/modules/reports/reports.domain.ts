import {
  type CalendarDate,
  type Paise,
  subtractPaise,
  sumPaise,
  type TransactionType,
} from "@money-manager/shared";

/** The parts of a transaction the balance looks at. */
export type BalanceTransaction = {
  type: TransactionType;
  amount: Paise;
  date: CalendarDate;
  deletedAt: Date | null;
};

/** Income and expense totals of the transactions that count toward the balance. */
export type BalanceTotals = { income: Paise; expense: Paise };

/**
 * Whether a transaction counts toward the balance: dated on or after the opening balance date
 * (FR-9.15) and not in the Trash (FR-9.17). Lending transactions count like any other.
 */
export function countsTowardBalance(
  transaction: Pick<BalanceTransaction, "date" | "deletedAt">,
  openingDate: CalendarDate,
): boolean {
  return transaction.deletedAt === null && transaction.date >= openingDate;
}

/** balance = opening balance + income − expenses; it may be negative (FR-9.13, FR-9.16). */
export function balanceFromTotals(openingBalance: Paise, totals: BalanceTotals): Paise {
  return subtractPaise(sumPaise([openingBalance, totals.income]), totals.expense);
}

/** The overall balance from a list of transactions (Spec Rule 9, Overall balance). */
export function calculateBalance(
  openingBalance: Paise,
  openingDate: CalendarDate,
  transactions: readonly BalanceTransaction[],
): Paise {
  const counted = transactions.filter((t) => countsTowardBalance(t, openingDate));
  const totalOf = (type: TransactionType) =>
    sumPaise(counted.filter((t) => t.type === type).map((t) => t.amount));
  return balanceFromTotals(openingBalance, {
    income: totalOf("income"),
    expense: totalOf("expense"),
  });
}
