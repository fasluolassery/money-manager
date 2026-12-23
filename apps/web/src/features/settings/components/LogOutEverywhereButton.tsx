import { useState } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog.js";
import { Button } from "@/components/ui/button.js";
import { signOutAllSessions } from "@/lib/auth-session.js";
import { useSignOut } from "../use-sign-out.js";

/**
 * Logs out of every device, this one included, after a confirmation (FR-10.9, UI.md 7.1). Every
 * session is deleted at once, so other devices are signed out on their next request (D-41).
 */
export function LogOutEverywhereButton() {
  const [confirming, setConfirming] = useState(false);
  const { busy, run } = useSignOut(signOutAllSessions);
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        className="justify-start px-2"
        busy={busy}
        onClick={() => setConfirming(true)}
      >
        Log out of all devices
      </Button>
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
