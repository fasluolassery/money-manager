import { ERROR_MESSAGES } from "@money-manager/shared";
import { useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button.js";
import { signOutCurrentSession, useInvalidateAuthSession } from "@/lib/auth-session.js";

/** Logs out of this device only (FR-1.4); all devices comes with #53. */
export function LogOutButton() {
  const navigate = useNavigate();
  const invalidateSession = useInvalidateAuthSession();
  const [busy, setBusy] = useState(false);

  async function logOut() {
    setBusy(true);
    try {
      await signOutCurrentSession();
      invalidateSession();
      void navigate("/sign-in", { replace: true });
    } catch {
      toast.error(ERROR_MESSAGES.INTERNAL_ERROR);
      setBusy(false);
    }
  }

  return (
    <Button
      type="button"
      variant="ghost"
      className="justify-start px-2"
      busy={busy}
      onClick={() => void logOut()}
    >
      Log out
    </Button>
  );
}
