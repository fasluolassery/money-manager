import { Button } from "@/components/ui/button.js";
import { signOutCurrentSession } from "@/lib/auth-session.js";
import { useSignOut } from "../use-sign-out.js";

/** Logs out of this device only (FR-12.7). */
export function LogOutButton() {
  const { busy, run } = useSignOut(signOutCurrentSession);
  return (
    <Button type="button" variant="ghost" className="justify-start px-2" busy={busy} onClick={run}>
      Log out
    </Button>
  );
}
