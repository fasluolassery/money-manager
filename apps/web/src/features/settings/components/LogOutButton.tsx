import { signOutCurrentSession } from "@/lib/auth-session.js";
import { useSignOut } from "../use-sign-out.js";
import { SettingsAction } from "./SettingsRow.js";

/** Logs out of this device only (FR-12.7). */
export function LogOutButton() {
  const { busy, run } = useSignOut(signOutCurrentSession);
  return <SettingsAction label="Log out" busy={busy} onClick={run} />;
}
