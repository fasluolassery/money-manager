import { ErrorState } from "@/components/ErrorState.js";
import { PageFrame } from "@/components/PageFrame.js";
import { Skeleton } from "@/components/ui/skeleton.js";
import { ApiError } from "@/lib/api-client.js";

interface RecordPlaceholderProps {
  error: Error | null;
  onRetry: () => void;
  showSkeleton: boolean;
  /** What the message calls it, e.g. "bill". */
  record: string;
  /** The list it belongs to. */
  back: { to: string; label: string };
}

function RecordError({ error, onRetry, record, back }: RecordPlaceholderProps) {
  const apiError = error instanceof ApiError ? error : undefined;
  if (apiError?.code === "NOT_FOUND") {
    return <ErrorState message={`This ${record} doesn't exist.`} back={back} />;
  }
  return <ErrorState requestId={apiError?.requestId} onRetry={onRetry} />;
}

/**
 * A detail screen without its record: still loading, gone for good with a way to its list, or an
 * error with Retry. Back is there in every case.
 */
export function RecordPlaceholder(props: RecordPlaceholderProps) {
  return (
    <PageFrame back="always" narrow>
      {props.error !== null ? (
        <RecordError {...props} />
      ) : (
        props.showSkeleton && <Skeleton className="h-48 w-full" aria-label="Loading" />
      )}
    </PageFrame>
  );
}
