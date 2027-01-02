import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";
import { BottomPanel } from "@/components/BottomPanel.js";
import { Button } from "@/components/ui/button.js";
import { useBottomSlot } from "@/lib/bottom-slot.js";
import { SINGLE_COLUMN_CLASS } from "@/lib/card-list.js";
import { useGoBack } from "@/lib/use-go-back.js";
import { cn } from "@/lib/utils.js";

interface PageFrameProps {
  /** Left out where the page's first card holds its heading, as on a bill. */
  title?: string;
  /** "phone" where the laptop's sidebar leads here; "always" for a page inside a section. */
  back?: "phone" | "always" | "never";
  /** Top right, on phones and laptops. */
  corner?: ReactNode;
  /** In the bottom part on phones, beside the title on laptops. */
  actions?: ReactNode;
  /** One readable column, centred on laptops (UI.md 4.8). */
  narrow?: boolean;
  children?: ReactNode;
}

function BackButton({ phoneOnly }: { phoneOnly: boolean }) {
  const goBack = useGoBack();
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Back"
      onClick={goBack}
      className={cn("shrink-0 bg-surface", phoneOnly && "md:hidden")}
    >
      <ChevronLeft aria-hidden className="icon-content" />
    </Button>
  );
}

/** Every page in the app's shell: Back, the title and the page's actions (UI.md 5.3). */
export function PageFrame(props: PageFrameProps) {
  const { title, back = "phone", corner, actions, narrow = false, children } = props;
  const onPhone = useBottomSlot() !== null;
  return (
    <div className={cn("flex flex-col gap-4 md:gap-6", narrow && SINGLE_COLUMN_CLASS)}>
      <div className="flex min-h-11 flex-wrap items-center gap-x-4 gap-y-2">
        <div className="mr-auto flex min-h-11 min-w-0 items-center gap-3">
          {back !== "never" && <BackButton phoneOnly={back === "phone"} />}
          {title !== undefined && (
            <h1 className="min-w-0 text-heading text-text md:text-title">{title}</h1>
          )}
        </div>
        {corner}
        {!onPhone && actions}
      </div>
      {children}
      {onPhone && actions !== undefined && <BottomPanel>{actions}</BottomPanel>}
    </div>
  );
}
