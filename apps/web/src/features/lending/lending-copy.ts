import {
  formatRupees,
  type LendingDirection,
  type LendingResponse,
  progressPercent,
} from "@money-manager/shared";

type Who = { person: string; direction: LendingDirection };

/** "Rahul owes you" or "You owe Vikram", as UI.md 3.1 words it (glossary: "lending record"). */
export function owedLine(record: Who): string {
  return record.direction === "lent" ? `${record.person} owes you` : `You owe ${record.person}`;
}

/** The record's heading: who owes whom, or "Settled with Rahul" once nothing remains (FR-8.6). */
export function recordLine(record: Who & Pick<LendingResponse, "status">): string {
  return record.status === "settled" ? `Settled with ${record.person}` : owedLine(record);
}

/** "₹3,000 of ₹5,000" repaid, and how far along that is (UI.md 3.5, FR-8.5). */
export function repaidProgress(record: Pick<LendingResponse, "totalRepaid" | "amount">) {
  return {
    percent: progressPercent(record.totalRepaid, record.amount),
    label: `${formatRupees(record.totalRepaid)} of ${formatRupees(record.amount)}`,
  };
}

/** The message when this change settled the record (UI.md 9.3), or null when it didn't. */
export function settledMessage(record: LendingResponse, before: LendingResponse | null) {
  const newlySettled = record.status === "settled" && before?.status !== "settled";
  return newlySettled ? `All settled with ${record.person}` : null;
}
