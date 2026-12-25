import { type ReactNode, useId } from "react";
import { Card } from "@/components/ui/card.js";

interface SectionCardProps {
  title: string;
  /** A link, button or note on the right of the heading. */
  action?: ReactNode;
  children: ReactNode;
}

/**
 * A card with its heading inside, so cards side by side start at the same height (UI.md 5.3). List
 * rows bring their own padding, so the card has less of it under them.
 */
export function SectionCard({ title, action, children }: SectionCardProps) {
  const id = useId();
  return (
    <section aria-labelledby={id}>
      <Card className="flex flex-col gap-1 px-4 pt-3 pb-2 md:px-5 md:pt-4 md:pb-3">
        <div className="flex min-h-8 flex-wrap items-center justify-between gap-x-3">
          <h2 id={id} className="text-heading text-text">
            {title}
          </h2>
          {action}
        </div>
        {children}
      </Card>
    </section>
  );
}
