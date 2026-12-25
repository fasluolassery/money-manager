import type { MeResponse } from "@money-manager/shared";
import { useState } from "react";
import { TimezonePopover } from "@/features/users/components/TimezonePicker.js";
import { useProfileSave } from "../use-profile-save.js";
import { SETTINGS_ROW_CLASS, SettingsRowContent } from "./SettingsRow.js";

/**
 * The timezone, saved as soon as one is picked. It decides what "today" is; saved dates never
 * change (FR-9.8, Spec Rule 9).
 */
export function TimezoneSetting({ me }: { me: MeResponse }) {
  const [error, setError] = useState<string | undefined>();
  const { save, isSaving } = useProfileSave((errors) => setError(errors[0]?.message));
  function change(timezone: string) {
    setError(undefined);
    if (timezone !== me.timezone) save({ version: me.version, timezone });
  }
  return (
    <>
      <TimezonePopover value={me.timezone} onChange={change}>
        <button type="button" className={SETTINGS_ROW_CLASS} disabled={isSaving}>
          <SettingsRowContent label="Timezone" value={me.timezone} />
        </button>
      </TimezonePopover>
      {error !== undefined && (
        <p role="alert" className="px-2 text-caption text-alert">
          {error}
        </p>
      )}
    </>
  );
}
