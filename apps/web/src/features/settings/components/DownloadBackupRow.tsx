import { Download, Loader2 } from "lucide-react";
import { useDownloadBackup } from "@/features/users/api.js";
import { SETTINGS_ROW_CLASS } from "./SettingsRow.js";

/** Settings → Data → Download backup (UI.md 3.7, FR-10.3): saves everything as one JSON file. */
export function DownloadBackupRow() {
  const download = useDownloadBackup();
  return (
    <button
      type="button"
      className={SETTINGS_ROW_CLASS}
      disabled={download.isPending}
      aria-busy={download.isPending}
      onClick={() => download.mutate()}
    >
      <span>Download backup</span>
      {download.isPending ? (
        <Loader2 aria-hidden className="icon-content animate-spin text-text-muted" />
      ) : (
        <Download aria-hidden className="icon-content text-text-muted" />
      )}
    </button>
  );
}
