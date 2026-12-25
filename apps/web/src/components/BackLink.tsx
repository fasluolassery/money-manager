import { ChevronLeft } from "lucide-react";
import { Link } from "react-router";

interface BackLinkProps {
  to: string;
  label?: string;
}

/** The way back at the top of a screen inside a section (UI.md 3.6, 3.14). */
export function BackLink({ to, label = "Back" }: BackLinkProps) {
  return (
    <Link
      to={to}
      className="-ml-1 inline-flex min-h-11 items-center gap-1 self-start pr-2 text-label text-primary"
    >
      <ChevronLeft className="h-4 w-4" aria-hidden />
      {label}
    </Link>
  );
}
