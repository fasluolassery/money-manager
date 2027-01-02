import {
  type BillDetailResponse,
  type CalendarDate,
  DEFAULT_TIMEZONE,
  formatListDate,
  todayIn,
} from "@money-manager/shared";
import { useState } from "react";
import { useParams } from "react-router";
import { Amount } from "@/components/Amount.js";
import { EditButton } from "@/components/EditButton.js";
import { IconTile } from "@/components/icon-tile/index.js";
import { PageFrame } from "@/components/PageFrame.js";
import { RecordPlaceholder } from "@/components/RecordPlaceholder.js";
import { Button } from "@/components/ui/button.js";
import { Card } from "@/components/ui/card.js";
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
import { useDelayedLoading } from "@/lib/use-delayed-loading.js";
import { useGoBack } from "@/lib/use-go-back.js";
import { usePageTitle } from "@/lib/use-page-title.js";

const FREQUENCY_WORDS = { monthly: "Monthly", quarterly: "Every 3 months" } as const;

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
    <Card className="flex flex-col gap-4 p-4 md:p-5">
      <div className="flex items-center gap-3">
        <IconTile {...billLook(bill, categories)} size="lg" />
        <h1 className="flex-1 text-heading text-text">{bill.name}</h1>
        <BillStatusBadge bill={bill} today={today} />
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-title">
          <Amount paise={bill.amount} variant="total" />
        </span>
        <p className="text-body text-text-muted">
          {`${FREQUENCY_WORDS[bill.frequency]}, next due ${formatListDate(bill.nextDueDate)}`}
        </p>
      </div>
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
    </Card>
  );
}

interface BillFooterProps {
  bill: BillDetailResponse;
  actions: ReturnType<typeof useBillActions>;
  onDelete: () => void;
}

/** Pause or Resume, and Delete bill, under the bill's history. */
function BillFooter({ bill, actions, onDelete }: BillFooterProps) {
  const [resuming, setResuming] = useState(false);
  const paused = bill.status === "paused";
  return (
    <div className="flex flex-wrap justify-between gap-2">
      <Button
        variant="secondary"
        disabled={actions.busy}
        onClick={() => (paused ? setResuming(true) : actions.pause(bill))}
      >
        {paused ? "Resume bill" : "Pause bill"}
      </Button>
      <Button variant="danger-ghost" onClick={onDelete}>
        Delete bill
      </Button>
      <ResumeBillSheet
        bill={bill}
        open={resuming}
        onOpenChange={setResuming}
        busy={actions.busy}
        onResume={(date) => actions.resume(bill, date, () => setResuming(false))}
      />
    </div>
  );
}

const BACK = { to: "/plan/bills", label: "Back to Bills" };

type Sheet = "edit" | "pay" | null;

/**
 * A bill's detail (UI.md 3.6): Pay, Skip, its history with Undo latest, Edit, Pause or Resume,
 * and Delete bill (FR-7.12 to FR-7.19). Undo latest and Delete ask first (UI.md 7.1).
 */
export default function PlanBillDetailPage() {
  const { id = "" } = useParams();
  const leave = useGoBack(BACK.to);
  const { data: bill, isPending, error, refetch } = useBill(id);
  const { data: me } = useMe();
  usePageTitle(bill?.name ?? "Bill");
  const showSkeleton = useDelayedLoading(isPending);
  const actions = useBillActions();
  const [sheet, setSheet] = useState<Sheet>(null);
  const [confirm, setConfirm] = useState<BillConfirm>(null);
  const today = todayIn(me?.timezone ?? DEFAULT_TIMEZONE, new Date());
  const closeUnless = (name: Sheet) => (open: boolean) => setSheet(open ? name : null);

  if (error || bill === undefined) {
    return (
      <RecordPlaceholder
        error={error}
        onRetry={() => void refetch()}
        showSkeleton={showSkeleton}
        record="bill"
        back={BACK}
      />
    );
  }

  return (
    <PageFrame back="always" narrow corner={<EditButton onClick={() => setSheet("edit")} />}>
      <BillSummary
        bill={bill}
        today={today}
        busy={actions.busy}
        onPay={() => setSheet("pay")}
        onSkip={() => actions.skip(bill)}
      />
      <BillHistory bill={bill} busy={actions.busy} onUndoLatest={() => setConfirm("undo")} />
      <BillFooter bill={bill} actions={actions} onDelete={() => setConfirm("delete")} />
      <BillFormSheet bill={bill} open={sheet === "edit"} onOpenChange={closeUnless("edit")} />
      <PayBillSheet
        bill={sheet === "pay" ? bill : null}
        today={today}
        onOpenChange={closeUnless("pay")}
      />
      <BillDialogs
        bill={bill}
        confirm={confirm}
        onClose={() => setConfirm(null)}
        onUndo={() => actions.undoLatest(bill)}
        onDelete={() => actions.remove(bill, leave)}
      />
    </PageFrame>
  );
}
