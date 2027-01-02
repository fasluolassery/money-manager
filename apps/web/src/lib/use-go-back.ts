import { useCallback } from "react";
import { useNavigate } from "react-router";

/**
 * Goes to the page I came from, or to `fallback` when the app was opened on this one (FR-12.1).
 * React Router numbers the app's own steps in `history.state.idx`; the first page is 0.
 */
export function useGoBack(fallback = "/"): () => void {
  const navigate = useNavigate();
  return useCallback(() => {
    const step: unknown = window.history.state?.idx;
    if (typeof step === "number" && step > 0) void navigate(-1);
    else void navigate(fallback, { replace: true });
  }, [navigate, fallback]);
}
