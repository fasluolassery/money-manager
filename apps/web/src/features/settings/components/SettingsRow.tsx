import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";

type SettingsRowProps = { label: string; value?: ReactNode } & (
  | { to: string; onClick?: never }
  | { onClick: () => void; to?: never }
);

export const SETTINGS_ROW_CLASS =
  "flex min-h-12 w-full items-center justify-between gap-3 rounded-md px-2 text-left text-body text-text hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";

/** One Settings row: its name, the current value and a chevron (UI.md 3.7). */
export function SettingsRow({ label, value, to, onClick }: SettingsRowProps) {
  const content = (
    <>
      <span>{label}</span>
      <span className="flex items-center gap-1 text-text-muted">
        {value}
        <ChevronRight aria-hidden className="icon-content" />
      </span>
    </>
  );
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

/** A titled group of Settings rows (UI.md 3.7). */
export function SettingsSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1">
      <h2 className="px-2 text-caption text-text-muted">{title}</h2>
      {children}
    </section>
  );
}
