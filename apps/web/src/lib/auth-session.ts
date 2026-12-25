import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { TIMEOUT_MS } from "./api-client.js";
import { queryKeys } from "./query-keys.js";

export type AuthSession = {
  user: { id: string; name: string; email: string; image?: string | null };
  session: { id: string; expiresAt: Date | string };
};

/**
 * Session via Better Auth's HTTP endpoint (no client SDK in the initial bundle).
 * `null` means signed out (DESIGN 8.3, 8.11).
 */
export async function fetchAuthSession(): Promise<AuthSession | null> {
  const response = await fetch("/api/auth/get-session", {
    credentials: "include",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (response.status === 401) return null;
  // Anything else says nothing about being signed in, so the guard offers Retry instead.
  if (!response.ok) throw new Error("session check failed");
  const data: unknown = await response.json();
  if (data === null || typeof data !== "object" || !("user" in data)) return null;
  return data as AuthSession;
}

export const sessionQuery = queryOptions({
  queryKey: queryKeys.session(),
  queryFn: fetchAuthSession,
  staleTime: 60_000,
  retry: false,
});

export function useAuthSession() {
  return useQuery(sessionQuery);
}

/** Drop cached session after sign-in/out so guards see the new state. */
export function useInvalidateAuthSession() {
  const queryClient = useQueryClient();
  return () => queryClient.removeQueries({ queryKey: queryKeys.session() });
}

async function postAuth(path: string): Promise<void> {
  const response = await fetch(`/api/auth/${path}`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: "{}",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`${path} failed`);
  }
}

/** Current session only (DESIGN 7.3). */
export function signOutCurrentSession(): Promise<void> {
  return postAuth("sign-out");
}

/** Every session of the user, this device included (FR-10.9, DESIGN 7.3). */
export function signOutAllSessions(): Promise<void> {
  return postAuth("revoke-sessions");
}
