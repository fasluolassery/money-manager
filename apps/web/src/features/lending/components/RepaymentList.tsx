import { formatListDate, formatRupees, type LendingResponse } from "@money-manager/shared";
import { Amount } from "@/components/Amount.js";

type Repayment = LendingResponse["repayments"][number];

interface RepaymentListProps {
  record: LendingResponse;
  onEdit: (repayment: Repayment) => void;
}

/** The record's repayments, newest first; tap one to fix or delete it (FR-8.3, FR-8.10). */
export function RepaymentList({ record, onEdit }: RepaymentListProps) {
  return (
    <section className="flex flex-col gap-2" aria-labelledby="repayments">
      <h2 id="repayments" className="text-heading text-text">
        Repayments
      </h2>
      {record.repayments.length === 0 ? (
        <p className="text-body text-text-muted">Nothing repaid yet.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {[...record.repayments].reverse().map((r) => (
            <li key={r.id}>
              <button
                type="button"
                className="flex min-h-11 w-full items-center justify-between py-2 text-left"
                onClick={() => onEdit(r)}
                aria-label={`Edit repayment of ${formatRupees(r.amount)} on ${formatListDate(r.date)}`}
              >
                <span className="text-body text-text">{formatListDate(r.date)}</span>
                <Amount paise={r.amount} variant="total" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
