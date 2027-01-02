import type { TransactionType } from "@money-manager/shared";

/** What the payee is called: who an expense was paid to, or who an income came from. */
export const payeeLabel = (type: TransactionType) => (type === "income" ? "Paid by" : "Paid to");
