import { Download } from "lucide-react";
import { Button } from "@/components/ui/button.js";
import { Card } from "@/components/ui/card.js";
import { useDownloadBackup } from "@/features/users/api.js";

/**
 * "Time for a backup" with a Download button, once 30 days have passed since the last backup, or
 * since signup (FR-10.5, FR-12.3, UI.md 3.1). Downloading refreshes Home, which hides it.
 */
export function BackupReminderCard({ show }: { show: boolean }) {
  const download = useDownloadBackup();
  if (!show) return null;
  return (
    <Card
      role="region"
      aria-labelledby="backup-reminder"
      className="flex items-center gap-3 px-4 py-3 md:px-5"
    >
      <Download aria-hidden className="icon-content shrink-0 text-text-muted" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h2 id="backup-reminder" className="text-body text-text">
          Time for a backup
        </h2>
        <p className="text-caption text-text-muted">It's been a while since your last backup.</p>
      </div>
      <Button
        type="button"
        variant="secondary"
        busy={download.isPending}
        onClick={() => download.mutate()}
      >
        Download
      </Button>
    </Card>
  );
}
