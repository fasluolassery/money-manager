import {
  type CalendarDate,
  DEFAULT_TIMEZONE,
  formatListDate,
  formatRupees,
  type LendingResponse,
  todayIn,
} from "@money-manager/shared";
import { LENDING_LOOK } from "@money-manager/shared/icons";
import { ChevronLeft } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ConfirmDialog.js";
import { ErrorState } from "@/components/ErrorState.js";
import { IconTile } from "@/components/icon-tile/index.js";
import { ProgressBar } from "@/components/ProgressBar.js";
import { Button } from "@/components/ui/button.js";
import { Skeleton } from "@/components/ui/skeleton.js";
import { useDeleteLending, useLendingRecord } from "@/features/lending/api.js";
import { LendingStatus } from "@/features/lending/components/LendingCard.js";
import { LendingFormSheet } from "@/features/lending/components/LendingFormSheet.js";
import { RepaymentList } from "@/features/lending/components/RepaymentList.js";
import { RepaymentSheet } from "@/features/lending/components/RepaymentSheet.js";
import { recordLine, repaidProgress } from "@/features/lending/lending-copy.js";
import { saveErrorMessage, useMe } from "@/features/users/api.js";
import { ApiError } from "@/lib/api-client.js";
import { useDelayedLoading } from "@/lib/use-delayed-loading.js";
import { usePageTitle } from "@/lib/use-page-title.js";

type Repayment = LendingResponse["repayments"][number];

function DeleteRecordDialog({
  record,
  open,
  onOpenChange,
}: {
  record: LendingResponse;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const remove = useDeleteLending();
  const navigate = useNavigate();
  const what =
    record.repayments.length === 0
      ? "Its transaction is"
      : "Its repayments and all their transactions are";
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Delete the record with ${record.person}?`}
      description={`${what} deleted too, so your balance and reports change. This can't be undone.`}
      confirmLabel="Delete record"
      onConfirm={() =>
        remove.mutate(record, {
          onSuccess: () => void navigate("/plan/lending"),
          onError: (error) => toast.error(saveErrorMessage(error)),
        })
      }
    />
  );
}

/** Original, repaid and remaining (FR-8.5), the dates, and the main action, Add repayment. */
function RecordSummary({
  record,
  today,
  onRepay,
}: {
  record: LendingResponse;
  today: CalendarDate;
  onRepay: () => void;
}) {
  const settled = record.status === "settled";
  const progress = repaidProgress(record);
  const verb = record.direction === "lent" ? "Lent" : "Borrowed";
  const due = record.dueDate === null ? "" : ` · due ${formatListDate(record.dueDate)}`;
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <IconTile icon={LENDING_LOOK.icon} colour={LENDING_LOOK.colour} size="lg" />
        <h1 className="flex-1 text-heading text-text">{recordLine(record)}</h1>
        <LendingStatus record={record} today={today} />
      </div>
      <p className="text-body text-text-muted">{`${verb} on ${formatListDate(record.date)}${due}`}</p>
      {record.note !== null && <p className="text-caption text-text-muted">{record.note}</p>}
      <dl className="grid grid-cols-3 gap-3 text-center">
        {(
          [
            ["Original", record.amount],
            ["Repaid", record.totalRepaid],
            ["Remaining", record.remaining],
          ] as const
        ).map(([label, paise]) => (
          <div key={label} className="flex flex-col gap-1">
            <dt className="text-caption text-text-muted">{label}</dt>
            <dd className="text-label text-text">{formatRupees(paise)}</dd>
          </div>
        ))}
      </dl>
      <ProgressBar percent={progress.percent} label={progress.label} />
      <Button size="lg" onClick={onRepay} disabled={settled}>
        Add repayment
      </Button>
      {settled && (
        <p className="text-caption text-text-muted">Nothing is left, so this record is settled.</p>
      )}
    </section>
  );
}

/**
 * A lending record's detail (UI.md 3.6, 2.5): its figures, Add repayment, its repayments (tap one
 * to fix or delete it), Edit, and Delete record with a ConfirmDialog (FR-8.14).
 */
export default function PlanLendingDetailPage() {
  const { id = "" } = useParams();
  const { data: record, isPending, error, refetch } = useLendingRecord(id);
  const { data: me } = useMe();
  usePageTitle(record === undefined ? "Lending record" : recordLine(record));
  const showSkeleton = useDelayedLoading(isPending);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [repayment, setRepayment] = useState<Repayment | null | undefined>(undefined);
  const today = todayIn(me?.timezone ?? DEFAULT_TIMEZONE, new Date());

  if (error) {
    const requestId = error instanceof ApiError ? error.requestId : undefined;
    return <ErrorState requestId={requestId} onRetry={() => void refetch()} />;
  }
  if (record === undefined) {
    return showSkeleton ? <Skeleton className="h-48 w-full" aria-label="Loading" /> : null;
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <Link to="/plan/lending" className="flex items-center gap-1 text-label text-primary">
          <ChevronLeft className="h-4 w-4" aria-hidden />
          Back
        </Link>
        <Button variant="ghost" onClick={() => setEditing(true)}>
          Edit
        </Button>
      </div>
      <RecordSummary record={record} today={today} onRepay={() => setRepayment(null)} />
      <RepaymentList record={record} onEdit={setRepayment} />
      <Button variant="danger-ghost" onClick={() => setDeleting(true)}>
        Delete record
      </Button>
      <LendingFormSheet record={record} open={editing} onOpenChange={setEditing} />
      <RepaymentSheet
        record={record}
        repayment={repayment}
        onClose={() => setRepayment(undefined)}
      />
      <DeleteRecordDialog record={record} open={deleting} onOpenChange={setDeleting} />
    </div>
  );
}
