import { ChevronRight, Loader2 } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { GROUP_ROW_CLASS, GROUP_ROW_PRESSABLE_CLASS } from "@/components/GroupCard.js";
import { cn } from "@/lib/utils.js";

type SettingsRowProps = { label: string; value?: ReactNode } & (
  | { to: string; onClick?: never }
  | { onClick: () => void; to?: never }
);

export const SETTINGS_ROW_CLASS = `${GROUP_ROW_CLASS} ${GROUP_ROW_PRESSABLE_CLASS} justify-between`;

/** What a row shows: its name, the current value and a chevron. */
export function SettingsRowContent({ label, value }: { label: string; value?: ReactNode }) {
  return (
    <>
      <span>{label}</span>
      <span className="flex min-w-0 items-center gap-1 text-right text-text-muted">
        <span className="min-w-0 wrap-anywhere">{value}</span>
        <ChevronRight aria-hidden className="icon-content shrink-0" />
      </span>
    </>
  );
}

/** One Settings row: its name, the current value and a chevron (UI.md 3.7). */
export function SettingsRow({ label, value, to, onClick }: SettingsRowProps) {
  const content = <SettingsRowContent label={label} value={value} />;
  if (to !== undefined) {
    return (
      <Link to={to} className={SETTINGS_ROW_CLASS}>
        {content}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={SETTINGS_ROW_CLASS}>
      {content}
    </button>
  );
}

interface SettingsActionProps {
  label: string;
  onClick: () => void;
  busy?: boolean;
  danger?: boolean;
}

/** A row that does something instead of opening a setting, such as Log out (UI.md 3.7). */
export function SettingsAction({ label, onClick, busy, danger }: SettingsActionProps) {
  return (
    <button
      type="button"
      className={cn(SETTINGS_ROW_CLASS, danger && "text-alert hover:bg-alert-soft")}
      disabled={busy}
      aria-busy={busy}
      onClick={onClick}
    >
      {label}
      {busy && <Loader2 aria-hidden className="icon-content animate-spin text-text-muted" />}
    </button>
  );
}
