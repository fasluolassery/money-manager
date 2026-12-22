import type { MeResponse } from "@money-manager/shared";
import { useState } from "react";
import { TimezonePicker } from "@/features/users/components/TimezonePicker.js";
import { useProfileSave } from "../use-profile-save.js";

/**
 * The timezone, saved as soon as one is picked. It decides what "today" is; saved dates never
 * change (FR-9.8, Spec Rule 9).
 */
export function TimezoneSetting({ me }: { me: MeResponse }) {
  const [error, setError] = useState<string | undefined>();
  const { save, isSaving } = useProfileSave((errors) => setError(errors[0]?.message));
  return (
    <div className="px-2 py-1">
      <TimezonePicker
        value={me.timezone}
        onChange={(timezone) => {
          setError(undefined);
          if (timezone !== me.timezone) save({ version: me.version, timezone });
        }}
        error={error}
        disabled={isSaving}
      />
    </div>
  );
}
