import { QueryClient } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { queryKeys } from "@/lib/query-keys.js";
import { loadStartData } from "./start-data.js";

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Answers every request, and returns the addresses asked for. */
function stubServer(session: unknown) {
  const asked: string[] = [];
  vi.stubGlobal("fetch", async (url: string) => {
    asked.push(url);
    const body = url.endsWith("get-session") ? session : { success: true, data: { url } };
    return new Response(JSON.stringify(body), { status: 200 });
  });
  return asked;
}

const at = (pathname: string, search = "") => ({ pathname, search });

const SIGNED_IN = { user: { id: "u1" }, session: { id: "s1" } };

describe("loadStartData", () => {
  it("[FR-3.4] has the profile and Home's figures ready before Home opens", async () => {
    const asked = stubServer(SIGNED_IN);
    const client = new QueryClient();
    await loadStartData(client, at("/"));
    expect(asked).toEqual(["/api/auth/get-session", "/api/v1/me", "/api/v1/home"]);
    expect(client.getQueryData(queryKeys.home())).toBeDefined();
  });

  it("[FR-3.4] leaves Home's figures out on another screen", async () => {
    const asked = stubServer(SIGNED_IN);
    await loadStartData(new QueryClient(), at("/reports"));
    expect(asked).toEqual(["/api/auth/get-session", "/api/v1/me"]);
  });

  it("[FR-3.4] has the first transactions ready before Transactions opens", async () => {
    const asked = stubServer(SIGNED_IN);
    const client = new QueryClient();
    await loadStartData(client, at("/transactions"));
    expect(asked).toEqual(["/api/auth/get-session", "/api/v1/me", "/api/v1/transactions"]);
    expect(client.getQueryData(queryKeys.transactions.pages())).toBeDefined();
  });

  it("[FR-3.4] leaves a filtered list to the screen", async () => {
    const asked = stubServer(SIGNED_IN);
    await loadStartData(new QueryClient(), at("/transactions", "?q=swiggy"));
    expect(asked).toEqual(["/api/auth/get-session", "/api/v1/me"]);
  });

  it("[FR-2.3] asks for nothing private when signed out", async () => {
    const asked = stubServer(null);
    await loadStartData(new QueryClient(), at("/"));
    expect(asked).toEqual(["/api/auth/get-session"]);
  });

  it("[FR-3.8] leaves a failed session check to the route guard", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    await expect(loadStartData(new QueryClient(), at("/"))).resolves.toBeUndefined();
  });
});
