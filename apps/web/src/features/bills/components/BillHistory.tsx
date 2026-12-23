import { type BillDetailResponse, formatListDate } from "@money-manager/shared";
import { Amount } from "@/components/Amount.js";
import { Button } from "@/components/ui/button.js";

interface BillHistoryProps {
  bill: BillDetailResponse;
  onUndoLatest: () => void;
  busy: boolean;
}

/**
 * The bill's cycles, newest first: each due date, paid with its amount or skipped (FR-7.18).
 * Undo works on the latest cycle only (FR-7.19).
 */
export function BillHistory({ bill, onUndoLatest, busy }: BillHistoryProps) {
  return (
    <section className="flex flex-col gap-2" aria-labelledby="bill-history">
      <div className="flex items-center justify-between">
        <h2 id="bill-history" className="text-heading text-text">
          History
        </h2>
        {bill.cycles.length > 0 && (
          <Button variant="ghost" size="sm" onClick={onUndoLatest} disabled={busy}>
            Undo latest
          </Button>
        )}
      </div>
      {bill.cycles.length === 0 ? (
        <p className="text-body text-text-muted">Nothing paid or skipped yet.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {bill.cycles.map((cycle) => (
            <li key={cycle.id} className="flex min-h-11 items-center gap-3 py-2">
              <span className="w-28 text-body text-text">{formatListDate(cycle.dueDate)}</span>
              <span className="flex-1 text-body text-text-muted">
                {cycle.status === "paid" ? "Paid" : "Skipped"}
              </span>
              {cycle.amount !== null && <Amount paise={cycle.amount} variant="expense" />}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
