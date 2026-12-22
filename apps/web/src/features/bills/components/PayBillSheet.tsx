import {
  type BillResponse,
  type CalendarDate,
  type Paise,
  payBillBodySchema,
} from "@money-manager/shared";
import { useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { toast } from "sonner";
import { MoneyInput } from "@/components/MoneyInput.js";
import { ResponsiveDrawer } from "@/components/ResponsiveDrawer.js";
import { Button } from "@/components/ui/button.js";
import { saveErrorMessage } from "@/features/users/api.js";
import { celebrate } from "@/lib/celebrate.js";
import { handleStaleRecord } from "@/lib/handle-stale-record.js";
import { queryKeys } from "@/lib/query-keys.js";
import { usePayBill, useUndoBillCycle } from "../api.js";

/** Toasts last 6 seconds when they carry an action (UI.md 7.2). */
const ACTION_TOAST_MS = 6000;

/**
 * Pays and toasts "Electricity paid" with Undo, which undoes the cycle (UI.md 2.4, 7.1); paid on
 * or before its due date, the check mark draws itself (UI.md 6.4). The sheet closes straight away
 * (UI.md 6.5); a stale bill shows Reload, anything else the message.
 */
function usePayAndToast(today: CalendarDate, onPaid: () => void) {
  const queryClient = useQueryClient();
  const pay = usePayBill();
  const undo = useUndoBillCycle();
  const run = (bill: BillResponse, amount: Paise) =>
    pay.mutate(
      { bill, amount },
      {
        onSuccess: (paid) => {
          onPaid();
          const options = {
            duration: ACTION_TOAST_MS,
            action: { label: "Undo", onClick: () => undo.mutate({ bill: paid }) },
          };
          const message = `${bill.name} paid`;
          if (today <= bill.nextDueDate) celebrate("small", message, options);
          else toast.success(message, options);
        },
        onError: (error) => {
          if (handleStaleRecord(error, queryClient, queryKeys.home())) return onPaid();
          toast.error(saveErrorMessage(error));
        },
      },
    );
  return { run, isPaying: pay.isPending };
}

interface PayBillFormProps {
  bill: BillResponse;
  today: CalendarDate;
  onPaid: () => void;
}

function PayBillForm({ bill, today, onPaid }: PayBillFormProps) {
  const [amount, setAmount] = React.useState<Paise | null>(bill.amount);
  const [error, setError] = React.useState<string>();
  const { run, isPaying } = usePayAndToast(today, onPaid);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = payBillBodySchema.safeParse({ version: bill.version, amount });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message);
    run(bill, parsed.data.amount);
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      <MoneyInput
        label="Amount"
        size="xl"
        value={amount}
        onChange={(value) => {
          setAmount(value);
          setError(undefined);
        }}
        error={error}
        disabled={isPaying}
        autoFocus
      />
      <Button type="submit" size="lg" busy={isPaying}>
        Pay bill
      </Button>
    </form>
  );
}

interface PayBillSheetProps {
  bill: BillResponse | null;
  /** Today in the user's timezone, to tell an on-time payment (UI.md 6.4). */
  today: CalendarDate;
  onOpenChange: (open: boolean) => void;
}

/**
 * Pay a bill (UI.md 2.4): the amount is prefilled with the bill's and can change before paying,
 * for bills that vary (FR-7.12). Paying records an expense for today (FR-7.13).
 */
export function PayBillSheet({ bill, today, onOpenChange }: PayBillSheetProps) {
  return (
    <ResponsiveDrawer
      open={bill !== null}
      onOpenChange={onOpenChange}
      title={bill === null ? "Pay bill" : `Pay ${bill.name}`}
      description="Change the amount if this bill was different this time."
    >
      {bill !== null && (
        <PayBillForm bill={bill} today={today} onPaid={() => onOpenChange(false)} />
      )}
    </ResponsiveDrawer>
  );
}
