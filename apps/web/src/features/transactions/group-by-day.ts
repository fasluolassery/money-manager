import {
  type CalendarDate,
  formatListDate,
  type Paise,
  sumPaise,
  type TransactionResponse,
} from "@money-manager/shared";

export type TransactionDay = {
  date: CalendarDate;
  /** What went out that day (Spec Rule 9): its expenses, Lending included; never negative. */
  spent: Paise;
  transactions: TransactionResponse[];
};

/** What both ways of showing the days take: the list and the wide layout's table (UI.md 4.8). */
export interface TransactionDaysProps {
  days: TransactionDay[];
  today: CalendarDate;
  yesterday: CalendarDate;
  onOpen: (transaction: TransactionResponse) => void;
  /** A swiped row; `putBack` brings it back when deleting fails. */
  onDelete: (transaction: TransactionResponse, putBack: () => void) => void;
}

/** "Today", "Yesterday" or "24 Nov 2026" (Spec Rule 14). */
export function dayLabel(date: CalendarDate, today: CalendarDate, yesterday: CalendarDate) {
  if (date === today) return "Today";
  if (date === yesterday) return "Yesterday";
  return formatListDate(date);
}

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
    if (transaction.type === "expense") day.spent = sumPaise([day.spent, transaction.amount]);
  }
  return days;
}

/** About as many rows as the tallest phone shows at once. */
const FIRST_SCREEN_ROWS = 12;

/** The newest whole days that fill the first screen, drawn before the rest (DESIGN 8.10). */
export function firstScreen(days: TransactionDay[]): TransactionDay[] {
  let rows = 0;
  const end = days.findIndex((day) => {
    rows += day.transactions.length;
    return rows >= FIRST_SCREEN_ROWS;
  });
  return end === -1 ? days : days.slice(0, end + 1);
}
