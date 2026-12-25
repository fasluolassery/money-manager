import type { TransactionResponse } from "@money-manager/shared";
import { Badge } from "@/components/ui/badge.js";

const SOURCE_LABELS = { bill: "Bill", lending: "Lending" } as const;

/** "Bill" or "Lending" on a transaction that comes from one (Spec Rule 9); nothing otherwise. */
export function SourceBadge({ source }: Pick<TransactionResponse, "source">) {
  if (source.kind === "manual") return null;
  return <Badge variant="source">{SOURCE_LABELS[source.kind]}</Badge>;
}
