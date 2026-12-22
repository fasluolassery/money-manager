import {
  fromLocalDate,
  type MeResponse,
  type Paise,
  patchMeBodySchema,
  todayIn,
  toLocalDate,
} from "@money-manager/shared";
import { Controller, useForm } from "react-hook-form";
import { DateField } from "@/components/DateField.js";
import { MoneyInput } from "@/components/MoneyInput.js";
import { ResponsiveDrawer } from "@/components/ResponsiveDrawer.js";
import { Button } from "@/components/ui/button.js";
import { useProfileSave } from "../use-profile-save.js";

type Values = { openingBalance: Paise | null; openingBalanceDate: Date | undefined };
const isField = (name: string): name is keyof Values =>
  name === "openingBalance" || name === "openingBalanceDate";

function OpeningBalanceForm({ me, onSaved }: { me: MeResponse; onSaved: () => void }) {
  const form = useForm<Values>({
    defaultValues: {
      openingBalance: me.openingBalance,
      openingBalanceDate: toLocalDate(me.openingBalanceDate),
    },
  });
  const { control, formState } = form;
  const showFieldErrors = (errors: { field: string; message: string }[]) => {
    for (const { field, message } of errors) if (isField(field)) form.setError(field, { message });
  };
  const { save, isSaving } = useProfileSave(showFieldErrors);
  const today = toLocalDate(todayIn(me.timezone, new Date()));

  const submit = form.handleSubmit((values) => {
    const parsed = patchMeBodySchema.safeParse({
      version: me.version,
      timezone: me.timezone,
      openingBalance: values.openingBalance ?? undefined,
      openingBalanceDate: values.openingBalanceDate && fromLocalDate(values.openingBalanceDate),
    });
    if (parsed.success) save(parsed.data, onSaved);
    else
      showFieldErrors(
        parsed.error.issues.map((i) => ({ field: String(i.path[0]), message: i.message })),
      );
  });

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      <Controller
        control={control}
        name="openingBalance"
        render={({ field }) => (
          <MoneyInput
            label="Opening balance"
            allowNegative
            value={field.value}
            onChange={field.onChange}
            error={formState.errors.openingBalance?.message}
            disabled={isSaving}
          />
        )}
      />
      <Controller
        control={control}
        name="openingBalanceDate"
        render={({ field }) => (
          <DateField
            label="As of"
            value={field.value}
            onChange={field.onChange}
            today={today}
            disableFuture
            error={formState.errors.openingBalanceDate?.message}
            disabled={isSaving}
          />
        )}
      />
      <Button type="submit" size="lg" busy={isSaving}>
        Save
      </Button>
    </form>
  );
}

interface OpeningBalanceSheetProps {
  me: MeResponse;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Opening balance and its date (FR-9.14). The balance counts transactions from that date on, so
 * Home's balance refreshes after a save (DESIGN 8.11).
 */
export function OpeningBalanceSheet({ me, open, onOpenChange }: OpeningBalanceSheetProps) {
  return (
    <ResponsiveDrawer
      open={open}
      onOpenChange={onOpenChange}
      title="Opening balance"
      description="The money you had on a date. Your balance counts from then on."
    >
      {open && <OpeningBalanceForm me={me} onSaved={() => onOpenChange(false)} />}
    </ResponsiveDrawer>
  );
}
