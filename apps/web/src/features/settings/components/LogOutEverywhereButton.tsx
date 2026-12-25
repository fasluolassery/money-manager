import { useState } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog.js";
import { signOutAllSessions } from "@/lib/auth-session.js";
import { useSignOut } from "../use-sign-out.js";
import { SettingsAction } from "./SettingsRow.js";

/**
 * Logs out of every device, this one included, after a confirmation (FR-10.9, UI.md 7.1). Every
 * session is deleted at once, so other devices are signed out on their next request (D-41).
 */
export function LogOutEverywhereButton() {
  const [confirming, setConfirming] = useState(false);
  const { busy, run } = useSignOut(signOutAllSessions);
  return (
    <>
      <SettingsAction
        label="Log out of all devices"
        busy={busy}
        onClick={() => setConfirming(true)}
      />
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Log out of all devices?"
        description="You'll be signed out everywhere, including this device, and will need to sign in again."
        confirmLabel="Log out of all devices"
        onConfirm={run}
      />
    </>
  );
}
