import { ErrorState } from "@/components/ErrorState.js";
import { ApiError } from "@/lib/api-client.js";

interface RecordErrorProps {
  error: Error;
  onRetry: () => void;
  /** What the message calls it, e.g. "bill". */
  record: string;
  /** The list it belongs to. */
  back: { to: string; label: string };
}

/** A detail screen that couldn't load: gone for good with a way back, or an error with Retry. */
export function RecordError({ error, onRetry, record, back }: RecordErrorProps) {
  const apiError = error instanceof ApiError ? error : undefined;
  if (apiError?.code === "NOT_FOUND") {
    return <ErrorState message={`This ${record} doesn't exist.`} back={back} />;
  }
  return <ErrorState requestId={apiError?.requestId} onRetry={onRetry} />;
}
