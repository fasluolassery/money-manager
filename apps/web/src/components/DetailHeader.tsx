import { BackLink } from "@/components/BackLink.js";
import { Button } from "@/components/ui/button.js";

/** The top row of a bill, goal or lending record's screen: Back and Edit (UI.md 3.6). */
export function DetailHeader({ backTo, onEdit }: { backTo: string; onEdit: () => void }) {
  return (
    <div className="flex items-center justify-between">
      <BackLink to={backTo} />
      <Button variant="secondary" onClick={onEdit}>
        Edit
      </Button>
    </div>
  );
}
