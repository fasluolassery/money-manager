import {
  type CalendarDate,
  DEFAULT_TIMEZONE,
  formatListDate,
  formatRupees,
  type LendingResponse,
  todayIn,
} from "@money-manager/shared";
import { LENDING_LOOK } from "@money-manager/shared/icons";
import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ConfirmDialog.js";
import { DetailHeader } from "@/components/DetailHeader.js";
import { IconTile } from "@/components/icon-tile/index.js";
import { ProgressBar } from "@/components/ProgressBar.js";
import { RecordError } from "@/components/RecordError.js";
import { Button } from "@/components/ui/button.js";
import { Card } from "@/components/ui/card.js";
import { Skeleton } from "@/components/ui/skeleton.js";
import { useDeleteLending, useLendingRecord } from "@/features/lending/api.js";
import { LendingStatus } from "@/features/lending/components/LendingCard.js";
import { LendingFormSheet } from "@/features/lending/components/LendingFormSheet.js";
import { RepaymentList } from "@/features/lending/components/RepaymentList.js";
import { RepaymentSheet } from "@/features/lending/components/RepaymentSheet.js";
import { recordLine, repaidProgress } from "@/features/lending/lending-copy.js";
import { saveErrorMessage, useMe } from "@/features/users/api.js";
import { SINGLE_COLUMN_CLASS } from "@/lib/card-list.js";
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
    <Card className="flex flex-col gap-4 p-4 md:p-5">
      <div className="flex items-center gap-3">
        <IconTile icon={LENDING_LOOK.icon} colour={LENDING_LOOK.colour} size="lg" />
        <h1 className="flex-1 text-heading text-text">{recordLine(record)}</h1>
        {/* A due date still ahead is in the line below. */}
        {record.status !== "open" && <LendingStatus record={record} today={today} />}
      </div>
      <p className="text-body text-text-muted">{`${verb} on ${formatListDate(record.date)}${due}`}</p>
      {record.note !== null && <p className="text-caption text-text-muted">{record.note}</p>}
      <dl className="flex flex-wrap justify-between gap-x-4 gap-y-3">
        {(
          [
            ["Original", record.amount],
            ["Repaid", record.totalRepaid],
            ["Remaining", record.remaining],
          ] as const
        ).map(([label, paise]) => (
          <div key={label} className="flex flex-col">
            <dt className="text-label text-text-muted">{label}</dt>
            <dd className="text-heading text-text tabular-nums">{formatRupees(paise)}</dd>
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
    </Card>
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
    return (
      <RecordError
        error={error}
        onRetry={() => void refetch()}
        record="lending record"
        back={{ to: "/plan/lending", label: "Back to Lending" }}
      />
    );
  }
  if (record === undefined) {
    return showSkeleton ? <Skeleton className="h-48 w-full" aria-label="Loading" /> : null;
  }

  return (
    <div className={`flex flex-col gap-6 ${SINGLE_COLUMN_CLASS}`}>
      <DetailHeader backTo="/plan/lending" onEdit={() => setEditing(true)} />
      <RecordSummary record={record} today={today} onRepay={() => setRepayment(null)} />
      <RepaymentList record={record} onEdit={setRepayment} />
      <Button variant="danger-ghost" className="self-end" onClick={() => setDeleting(true)}>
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
