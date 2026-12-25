import { formatRupees, type MeResponse } from "@money-manager/shared";
import { useState } from "react";
import { ErrorState } from "@/components/ErrorState.js";
import { Skeleton } from "@/components/ui/skeleton.js";
import { DeleteAccountButton } from "@/features/settings/components/DeleteAccountButton.js";
import { DownloadBackupRow } from "@/features/settings/components/DownloadBackupRow.js";
import { LogOutButton } from "@/features/settings/components/LogOutButton.js";
import { LogOutEverywhereButton } from "@/features/settings/components/LogOutEverywhereButton.js";
import { OpeningBalanceSheet } from "@/features/settings/components/OpeningBalanceSheet.js";
import { SettingsRow, SettingsSection } from "@/features/settings/components/SettingsRow.js";
import {
  THEME_LABELS,
  ThemeSheet,
  useThemeChoice,
} from "@/features/settings/components/ThemeSheet.js";
import { TimezoneSetting } from "@/features/settings/components/TimezoneSetting.js";
import { useMe } from "@/features/users/api.js";
import { ApiError } from "@/lib/api-client.js";
import { APP_VERSION } from "@/lib/app-version.js";
import { SINGLE_COLUMN_CLASS } from "@/lib/card-list.js";
import { useDelayedLoading } from "@/lib/use-delayed-loading.js";
import { usePageTitle } from "@/lib/use-page-title.js";

type Sheet = "openingBalance" | "theme" | null;

function SettingsSections({ me }: { me: MeResponse }) {
  const [sheet, setSheet] = useState<Sheet>(null);
  const theme = useThemeChoice();
  const closeUnless = (name: Sheet) => (open: boolean) => setSheet(open ? name : null);
  return (
    <>
      <SettingsSection title="Money">
        <SettingsRow
          label="Opening balance"
          value={formatRupees(me.openingBalance)}
          onClick={() => setSheet("openingBalance")}
        />
        <SettingsRow label="Categories" to="/settings/categories" />
      </SettingsSection>
      <SettingsSection title="App">
        <SettingsRow
          label="Theme"
          value={THEME_LABELS[theme.choice]}
          onClick={() => setSheet("theme")}
        />
        <TimezoneSetting me={me} />
      </SettingsSection>
      <SettingsSection title="Data">
        <DownloadBackupRow />
      </SettingsSection>
      <SettingsSection title="Account">
        <p className="px-2 text-body text-text-muted">{me.email}</p>
        <LogOutButton />
        <LogOutEverywhereButton />
      </SettingsSection>
      <SettingsSection title="Danger zone">
        <DeleteAccountButton />
      </SettingsSection>
      <OpeningBalanceSheet
        me={me}
        open={sheet === "openingBalance"}
        onOpenChange={closeUnless("openingBalance")}
      />
      <ThemeSheet
        open={sheet === "theme"}
        onOpenChange={closeUnless("theme")}
        choice={theme.choice}
        onChange={theme.change}
      />
    </>
  );
}

/** Settings (UI.md 3.7, FR-12.7). */
export default function SettingsPage() {
  usePageTitle("Settings");
  const me = useMe();
  const showSkeleton = useDelayedLoading(me.isPending);
  return (
    <div className={`flex flex-col gap-6 ${SINGLE_COLUMN_CLASS}`}>
      <h1 className="text-title text-text">Settings</h1>
      {me.isError ? (
        <ErrorState
          requestId={me.error instanceof ApiError ? me.error.requestId : undefined}
          onRetry={() => void me.refetch()}
        />
      ) : me.data === undefined ? (
        showSkeleton && <Skeleton className="h-64 w-full" aria-label="Loading" />
      ) : (
        <SettingsSections me={me.data} />
      )}
      <p className="text-center text-caption text-text-muted">Version {APP_VERSION}</p>
    </div>
  );
}
