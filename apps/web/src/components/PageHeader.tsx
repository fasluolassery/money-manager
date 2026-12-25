import type { ReactNode } from "react";

interface PageHeaderProps {
  title: string;
  /** The page's own actions, on the right; they move under the title when there's no room. */
  children?: ReactNode;
}

/** The top of every main page: its title and its actions, always at the same height (UI.md 5.3). */
export function PageHeader({ title, children }: PageHeaderProps) {
  return (
    <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <h1 className="flex min-h-11 items-center text-title text-text">{title}</h1>
      {children}
    </div>
  );
}
