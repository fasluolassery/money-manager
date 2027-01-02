import { Button } from "@/components/ui/button.js";

/** Edit, in the corner of a bill, goal or lending record's page (UI.md 3.6). */
export function EditButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="secondary" onClick={onClick}>
      Edit
    </Button>
  );
}
