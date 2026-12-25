import { ChevronRight, Loader2 } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { cn } from "@/lib/utils.js";

type SettingsRowProps = { label: string; value?: ReactNode } & (
  | { to: string; onClick?: never }
  | { onClick: () => void; to?: never }
);

export const SETTINGS_ROW_CLASS =
  "flex min-h-12 w-full items-center justify-between gap-3 rounded-md px-2 text-left text-body text-text hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";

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

/** A titled group of Settings rows (UI.md 3.7). */
export function SettingsSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1">
      <h2 className="px-2 text-caption text-text-muted">{title}</h2>
      {children}
    </section>
  );
}
