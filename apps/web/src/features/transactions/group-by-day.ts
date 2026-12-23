import type { CalendarDate, Paise, TransactionResponse } from "@money-manager/shared";

export type TransactionDay = {
  date: CalendarDate;
  /** What went out that day (Spec Rule 9): its expenses, Lending included; never negative. */
  spent: Paise;
  transactions: TransactionResponse[];
};

/**
 * Groups a newest-first list by date for the transaction list (FR-12.4, UI.md 3.3), each day
 * with its spent total. The list comes in pages, so a page can repeat an id the last one had;
 * each transaction is kept once.
 */
export function groupByDay(transactions: TransactionResponse[]): TransactionDay[] {
  const seen = new Set<string>();
  const days: TransactionDay[] = [];
  for (const transaction of transactions) {
    if (seen.has(transaction.id)) continue;
    seen.add(transaction.id);
    let day = days.at(-1);
    if (day?.date !== transaction.date) {
      day = { date: transaction.date, spent: 0 as Paise, transactions: [] };
      days.push(day);
    }
    day.transactions.push(transaction);
    if (transaction.type === "expense") day.spent = (day.spent + transaction.amount) as Paise;
  }
  return days;
}
