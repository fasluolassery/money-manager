import type { LendingResponse } from "@money-manager/shared";
import { toast } from "sonner";
import { celebrate } from "@/lib/celebrate.js";
import { settledMessage } from "./lending-copy.js";

/**
 * Toasts a saved change (UI.md 7.1); when the change settled the record, the confetti plays with
 * "All settled with Rahul" instead (UI.md 2.5, 6.4, 9.3).
 */
export function announceLendingSave(
  record: LendingResponse,
  before: LendingResponse | null,
  message: string,
) {
  const settled = settledMessage(record, before);
  if (settled === null) toast.success(message);
  else celebrate("big", settled);
}
