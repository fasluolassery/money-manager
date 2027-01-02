import {
  createContributionBodySchema,
  DEFAULT_TIMEZONE,
  fromLocalDate,
  type GoalResponse,
  type Paise,
  todayIn,
  toLocalDate,
} from "@money-manager/shared";
import { useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { toast } from "sonner";
import { DateField } from "@/components/DateField.js";
import { MoneyInput } from "@/components/MoneyInput.js";
import { ResponsiveDrawer } from "@/components/ResponsiveDrawer.js";
import { SheetSubmit } from "@/components/SheetSubmit.js";
import { Button } from "@/components/ui/button.js";
import { saveErrorMessage, useMe } from "@/features/users/api.js";
import { handleStaleRecord } from "@/lib/handle-stale-record.js";
import { queryKeys } from "@/lib/query-keys.js";
import { useAddContribution, useDeleteContribution, useEditContribution } from "../api.js";

type Contribution = GoalResponse["contributions"][number];

/** Saves, fixes or deletes a contribution and toasts as UI.md 7.1 says; stale shows Reload. */
function useContributionSave(goal: GoalResponse, onDone: () => void) {
  const queryClient = useQueryClient();
  const add = useAddContribution();
  const edit = useEditContribution();
  const remove = useDeleteContribution();
  const [idempotencyKey] = React.useState(() => crypto.randomUUID());
  const handlers = (message: string) => ({
    onSuccess: () => {
      onDone();
      toast.success(message);
    },
    onError: (error: unknown) => {
      if (!handleStaleRecord(error, queryClient, queryKeys.goals.all(), onDone))
        toast.error(saveErrorMessage(error));
    },
  });
  const save = (existing: Contribution | null, amount: Paise, date: string) => {
    const before = goal;
    if (existing === null) {
      const body = createContributionBodySchema.parse({
        version: goal.version,
        amount,
        date,
        idempotencyKey,
      });
      return add.mutate({ before, body }, handlers(`Added to ${goal.name}`));
    }
    const body = { version: goal.version, amount, date: date as Contribution["date"] };
    edit.mutate({ before, contributionId: existing.id, body }, handlers("Contribution updated"));
  };
  const destroy = (existing: Contribution) =>
    remove.mutate(
      { before: goal, contributionId: existing.id, body: {} },
      handlers("Contribution deleted"),
    );
  return { save, destroy, busy: add.isPending || edit.isPending || remove.isPending };
}

interface ContributionFormProps {
  goal: GoalResponse;
  contribution: Contribution | null;
  onDone: () => void;
}

function ContributionForm({ goal, contribution, onDone }: ContributionFormProps) {
  const { data: me } = useMe();
  const today = toLocalDate(todayIn(me?.timezone ?? DEFAULT_TIMEZONE, new Date()));
  const [amount, setAmount] = React.useState<Paise | null>(contribution?.amount ?? null);
  const [date, setDate] = React.useState<Date | undefined>(
    contribution === null ? today : toLocalDate(contribution.date),
  );
  const [error, setError] = React.useState<string>();
  const { save, destroy, busy } = useContributionSave(goal, onDone);

  const changeAmount = (value: Paise | null) => {
    setError(undefined);
    setAmount(value);
  };
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (amount === null || amount <= 0) return setError("Enter an amount");
    save(contribution, amount, fromLocalDate(date ?? today));
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      <MoneyInput
        autoFocus
        label="Amount"
        size="xl"
        error={error}
        disabled={busy}
        value={amount}
        onChange={changeAmount}
      />
      <DateField
        label="Date"
        value={date}
        onChange={setDate}
        today={today}
        disableFuture
        disabled={busy}
      />
      <SheetSubmit busy={busy}>Save</SheetSubmit>
      {contribution !== null && (
        <Button
          type="button"
          variant="danger-ghost"
          disabled={busy}
          onClick={() => destroy(contribution)}
        >
          Delete contribution
        </Button>
      )}
    </form>
  );
}

interface ContributionSheetProps {
  goal: GoalResponse;
  /** The contribution to fix, null to add money, or undefined when the sheet is closed. */
  contribution: Contribution | null | undefined;
  onClose: () => void;
}

/**
 * Add money to a goal, or fix or delete a contribution (UI.md 2.6, FR-6.2, FR-6.5). Contributions
 * stay inside the goal and make no transaction (FR-6.3).
 */
export function ContributionSheet({ goal, contribution, onClose }: ContributionSheetProps) {
  const open = contribution !== undefined;
  return (
    <ResponsiveDrawer
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={contribution === null ? `Add money to ${goal.name}` : "Edit contribution"}
    >
      {open && <ContributionForm goal={goal} contribution={contribution} onDone={onClose} />}
    </ResponsiveDrawer>
  );
}
