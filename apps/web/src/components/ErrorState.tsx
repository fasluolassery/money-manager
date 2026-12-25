import { lazy, Suspense } from "react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button.js";

const ErrorIllustration = lazy(() => import("@/assets/illustrations/ErrorIllustration.js"));

interface ErrorStateProps {
  /** Request ID shown so support can trace the error (DESIGN 9.5, UI.md 5.1). */
  requestId?: string;
  message?: string;
  onRetry?: () => void;
  /** The way out when trying again can't help, such as a page that doesn't exist. */
  back?: { to: string; label: string };
}

/** Error state with illustration, message, optional Retry or way back, and request ID (UI.md 5.1). */
export function ErrorState({ requestId, message, onRetry, back }: ErrorStateProps) {
  // With nothing else on the screen, the message is its heading (UI.md 8).
  const Message = back ? "h1" : "p";
  return (
    <div className="flex flex-col items-center gap-4 py-12 text-center">
      <Suspense fallback={<div className="h-32 w-32" aria-hidden />}>
        <ErrorIllustration className="h-32 w-32 text-primary" aria-hidden="true" role="img" />
      </Suspense>
      <div className="max-w-xs">
        <Message className="text-body text-text">
          {message ?? "Something went wrong. Try again in a moment."}
        </Message>
        {requestId && <p className="text-caption text-text-muted mt-1">Request ID: {requestId}</p>}
      </div>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Retry
        </Button>
      )}
      {back && (
        <Button asChild variant="secondary" size="sm">
          <Link to={back.to}>{back.label}</Link>
        </Button>
      )}
    </div>
  );
}
