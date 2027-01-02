import {
  DEFAULT_TIMEZONE,
  formatRupees,
  fromLocalDate,
  type LendingResponse,
  type Paise,
  sumPaise,
  todayIn,
  toLocalDate,
} from "@money-manager/shared";
import * as React from "react";
import { DateField } from "@/components/DateField.js";
import { MoneyInput } from "@/components/MoneyInput.js";
import { ResponsiveDrawer } from "@/components/ResponsiveDrawer.js";
import { SheetSubmit } from "@/components/SheetSubmit.js";
import { Button } from "@/components/ui/button.js";
import { useMe } from "@/features/users/api.js";
import { type Repayment, useRepaymentSave } from "../use-repayment-save.js";

interface RepaymentFormProps {
  record: LendingResponse;
  repayment: Repayment | null;
  onDone: () => void;
}

function RepaymentForm({ record, repayment, onDone }: RepaymentFormProps) {
  const { data: me } = useMe();
  const today = toLocalDate(todayIn(me?.timezone ?? DEFAULT_TIMEZONE, new Date()));
  // A new repayment starts at what's left, the usual full repayment (UI.md 2.5).
  const [amount, setAmount] = React.useState<Paise | null>(repayment?.amount ?? record.remaining);
  const [date, setDate] = React.useState<Date | undefined>(
    repayment === null ? today : toLocalDate(repayment.date),
  );
  const [error, setError] = React.useState<string>();
  const { save, destroy, busy } = useRepaymentSave(record, onDone, setError);
  // What this repayment can be at most: what's left, plus itself when fixing one (FR-8.4).
  const most =
    repayment === null ? record.remaining : sumPaise([record.remaining, repayment.amount]);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (amount === null || amount <= 0) return setError("Enter an amount");
    save(repayment, amount, fromLocalDate(date ?? today));
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <MoneyInput
          label="Amount"
          value={amount}
          onChange={(value) => {
            setError(undefined);
            setAmount(value);
          }}
          size="xl"
          autoFocus
          disabled={busy}
          error={error}
        />
        <p className="text-caption text-text-muted">{`Up to ${formatRupees(most)}`}</p>
      </div>
      <DateField
        label="Date"
        today={today}
        disableFuture
        value={date}
        onChange={setDate}
        disabled={busy}
      />
      <SheetSubmit busy={busy}>Save</SheetSubmit>
      {repayment !== null && (
        <Button
          type="button"
          variant="danger-ghost"
          disabled={busy}
          onClick={() => destroy(repayment)}
        >
          Delete repayment
        </Button>
      )}
    </form>
  );
}

interface RepaymentSheetProps {
  record: LendingResponse;
  /** The repayment to fix, null to add one, or undefined when the sheet is closed. */
  repayment: Repayment | null | undefined;
  onClose: () => void;
}

/**
 * Record a repayment, or fix or delete one (UI.md 2.5, FR-8.3, FR-8.10, FR-8.13). Each one is a
 * transaction in Lending.
 */
export function RepaymentSheet({ record, repayment, onClose }: RepaymentSheetProps) {
  const open = repayment !== undefined;
  return (
    <ResponsiveDrawer
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={repayment === null ? "Add repayment" : "Edit repayment"}
    >
      {open && <RepaymentForm record={record} repayment={repayment} onDone={onClose} />}
    </ResponsiveDrawer>
  );
}
