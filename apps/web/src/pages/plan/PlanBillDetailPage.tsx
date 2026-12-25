import {
  type BillDetailResponse,
  type CalendarDate,
  DEFAULT_TIMEZONE,
  formatListDate,
  formatRupees,
  todayIn,
} from "@money-manager/shared";
import { ChevronLeft } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ErrorState } from "@/components/ErrorState.js";
import { IconTile } from "@/components/icon-tile/index.js";
import { Button } from "@/components/ui/button.js";
import { Skeleton } from "@/components/ui/skeleton.js";
import { useBill } from "@/features/bills/api.js";
import { billLook } from "@/features/bills/bill-look.js";
import { BillStatusBadge } from "@/features/bills/components/BillCard.js";
import { type BillConfirm, BillDialogs } from "@/features/bills/components/BillDialogs.js";
import { BillFormSheet } from "@/features/bills/components/BillFormSheet.js";
import { BillHistory } from "@/features/bills/components/BillHistory.js";
import { PayBillSheet } from "@/features/bills/components/PayBillSheet.js";
import { ResumeBillSheet } from "@/features/bills/components/ResumeBillSheet.js";
import { useBillActions } from "@/features/bills/use-bill-actions.js";
import { useCategories } from "@/features/categories/api.js";
import { useMe } from "@/features/users/api.js";
import { ApiError } from "@/lib/api-client.js";
import { useDelayedLoading } from "@/lib/use-delayed-loading.js";
import { usePageTitle } from "@/lib/use-page-title.js";

const FREQUENCY_WORDS = { monthly: "monthly", quarterly: "every 3 months" } as const;

interface BillSummaryProps {
  bill: BillDetailResponse;
  today: CalendarDate;
  onPay: () => void;
  onSkip: () => void;
  busy: boolean;
}

/** The bill's figures and its main actions, Pay and Skip (UI.md 3.6, FR-7.11, FR-7.15). */
function BillSummary({ bill, today, onPay, onSkip, busy }: BillSummaryProps) {
  const { data: categories } = useCategories();
  const paused = bill.status === "paused";
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <IconTile {...billLook(bill, categories)} size="lg" />
        <h1 className="flex-1 text-heading text-text">{bill.name}</h1>
        <BillStatusBadge bill={bill} today={today} />
      </div>
      <p className="text-body text-text-muted">
        {`${formatRupees(bill.amount)} · ${FREQUENCY_WORDS[bill.frequency]} · next ${formatListDate(bill.nextDueDate)}`}
      </p>
      {bill.note !== null && <p className="text-caption text-text-muted">{bill.note}</p>}
      <div className="grid grid-cols-2 gap-3">
        <Button size="lg" onClick={onPay} disabled={paused || busy}>
          Pay
        </Button>
        <Button size="lg" variant="secondary" onClick={onSkip} disabled={paused || busy}>
          Skip
        </Button>
      </div>
      {paused && (
        <p className="text-caption text-text-muted">
          This bill is paused. Resume it to pay or skip.
        </p>
      )}
    </section>
  );
}

type Sheet = "edit" | "pay" | "resume" | null;

/**
 * A bill's detail (UI.md 3.6): Pay, Skip, its history with Undo latest, Edit, Pause or Resume,
 * and Delete bill (FR-7.12 to FR-7.19). Undo latest and Delete ask first (UI.md 7.1).
 */
export default function PlanBillDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { data: bill, isPending, error, refetch } = useBill(id);
  const { data: me } = useMe();
  usePageTitle(bill?.name ?? "Bill");
  const showSkeleton = useDelayedLoading(isPending);
  const actions = useBillActions();
  const [sheet, setSheet] = useState<Sheet>(null);
  const [confirm, setConfirm] = useState<BillConfirm>(null);
  const today = todayIn(me?.timezone ?? DEFAULT_TIMEZONE, new Date());
  const closeUnless = (name: Sheet) => (open: boolean) => setSheet(open ? name : null);

  if (error) {
    const requestId = error instanceof ApiError ? error.requestId : undefined;
    return <ErrorState requestId={requestId} onRetry={() => void refetch()} />;
  }
  if (bill === undefined) {
    return showSkeleton ? <Skeleton className="h-48 w-full" aria-label="Loading" /> : null;
  }
  const paused = bill.status === "paused";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <Link to="/plan/bills" className="flex items-center gap-1 text-label text-primary">
          <ChevronLeft className="h-4 w-4" aria-hidden />
          Back
        </Link>
        <Button variant="ghost" onClick={() => setSheet("edit")}>
          Edit
        </Button>
      </div>
      <BillSummary
        bill={bill}
        today={today}
        busy={actions.busy}
        onPay={() => setSheet("pay")}
        onSkip={() => actions.skip(bill)}
      />
      <BillHistory bill={bill} busy={actions.busy} onUndoLatest={() => setConfirm("undo")} />
      <div className="flex flex-col gap-2">
        <Button
          variant="secondary"
          disabled={actions.busy}
          onClick={() => (paused ? setSheet("resume") : actions.pause(bill))}
        >
          {paused ? "Resume bill" : "Pause bill"}
        </Button>
        <Button variant="danger-ghost" onClick={() => setConfirm("delete")}>
          Delete bill
        </Button>
      </div>
      <BillFormSheet bill={bill} open={sheet === "edit"} onOpenChange={closeUnless("edit")} />
      <PayBillSheet
        bill={sheet === "pay" ? bill : null}
        today={today}
        onOpenChange={closeUnless("pay")}
      />
      <ResumeBillSheet
        bill={bill}
        open={sheet === "resume"}
        onOpenChange={closeUnless("resume")}
        busy={actions.busy}
        onResume={(date) => actions.resume(bill, date, () => setSheet(null))}
      />
      <BillDialogs
        bill={bill}
        confirm={confirm}
        onClose={() => setConfirm(null)}
        onUndo={() => actions.undoLatest(bill)}
        onDelete={() => actions.remove(bill, () => void navigate("/plan/bills"))}
      />
    </div>
  );
}
