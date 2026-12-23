import { ERROR_MESSAGES } from "@money-manager/shared";
import { useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { useInvalidateAuthSession } from "@/lib/auth-session.js";

/**
 * Runs a sign-out (this device, or every device) and goes to `/sign-in`; a failure toasts the
 * catalogue message and leaves the user where they are (DESIGN 9.6).
 */
export function useSignOut(signOut: () => Promise<void>) {
  const navigate = useNavigate();
  const invalidateSession = useInvalidateAuthSession();
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    try {
      await signOut();
      invalidateSession();
      void navigate("/sign-in", { replace: true });
    } catch {
      toast.error(ERROR_MESSAGES.INTERNAL_ERROR);
      setBusy(false);
    }
  }

  return { busy, run: () => void run() };
}
