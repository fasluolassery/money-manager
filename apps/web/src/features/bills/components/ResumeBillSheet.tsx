import {
  type BillResponse,
  DEFAULT_TIMEZONE,
  fromLocalDate,
  todayIn,
  toLocalDate,
} from "@money-manager/shared";
import { useState } from "react";
import { DateField } from "@/components/DateField.js";
import { ResponsiveDrawer } from "@/components/ResponsiveDrawer.js";
import { Button } from "@/components/ui/button.js";
import { useMe } from "@/features/users/api.js";

interface ResumeBillSheetProps {
  bill: BillResponse;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onResume: (nextDueDate: string) => void;
  busy: boolean;
}

/** Resume a paused bill: I choose its next due date, which sets its day (FR-7.16). */
export function ResumeBillSheet({
  bill,
  open,
  onOpenChange,
  onResume,
  busy,
}: ResumeBillSheetProps) {
  const { data: me } = useMe();
  const today = toLocalDate(todayIn(me?.timezone ?? DEFAULT_TIMEZONE, new Date()));
  const [date, setDate] = useState<Date | undefined>(today);
  return (
    <ResponsiveDrawer
      open={open}
      onOpenChange={onOpenChange}
      title={`Resume ${bill.name}`}
      description="Choose when it's next due."
    >
      <form
        noValidate
        className="flex flex-col gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          if (date !== undefined) onResume(fromLocalDate(date));
        }}
      >
        <DateField label="Next due date" value={date} onChange={setDate} today={today} />
        <Button type="submit" size="lg" busy={busy} disabled={date === undefined}>
          Resume bill
        </Button>
      </form>
    </ResponsiveDrawer>
  );
}
