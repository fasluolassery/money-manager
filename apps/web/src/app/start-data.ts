import type { QueryClient } from "@tanstack/react-query";
import { homeQuery } from "@/features/home/api.js";
import { meQuery } from "@/features/users/api.js";
import { sessionQuery } from "@/lib/auth-session.js";

/**
 * Asks for the first screen's data while its code is still downloading, instead of after it
 * (DESIGN 12). Failures are left to the route guard and the screen, which ask again. Nothing but
 * the session is asked for until it says someone is signed in, so a signed-out visit stays quiet.
 */
export async function loadStartData(client: QueryClient, pathname: string): Promise<void> {
  if (pathname === "/sign-in") return;
  const session = await client.fetchQuery(sessionQuery).catch(() => null);
  if (session === null) return;
  await Promise.all([
    client.prefetchQuery(meQuery),
    pathname === "/" ? client.prefetchQuery(homeQuery) : undefined,
  ]);
}
