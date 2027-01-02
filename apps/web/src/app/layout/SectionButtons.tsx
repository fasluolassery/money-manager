import { Link } from "react-router";
import { Button } from "@/components/ui/button.js";
import { NAV_ITEMS } from "./NavItems.js";

/** The way from Home to the other sections on a phone; laptops have the sidebar (FR-12.1). */
export function SectionButtons() {
  return (
    <nav aria-label="Main navigation" className="flex flex-wrap gap-2 md:hidden">
      {NAV_ITEMS.filter((item) => item.href !== "/").map(({ href, label, icon: Icon }) => (
        <Button key={href} asChild variant="ghost" size="icon" className="bg-surface">
          <Link to={href} aria-label={label} title={label}>
            <Icon aria-hidden className="icon-content" />
          </Link>
        </Button>
      ))}
    </nav>
  );
}
