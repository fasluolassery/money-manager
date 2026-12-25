import { afterEach, describe, expect, it, vi } from "vitest";
import { TIMEOUT_MS } from "./api-client.js";
import { fetchAuthSession, signOutCurrentSession } from "./auth-session.js";

/** A server that never answers: the request ends only when its signal says so. */
const neverAnswers = (_url: string, init: RequestInit) =>
  new Promise<Response>((_resolve, reject) => {
    init.signal?.addEventListener("abort", () => reject(init.signal?.reason));
  });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("a server that never answers", () => {
  it.each([
    ["the session check", fetchAuthSession],
    ["signing out", signOutCurrentSession],
  ])("[FR-3.8] ends %s after 15 seconds, so Retry can be offered", async (_name, call) => {
    const timeout = vi.spyOn(AbortSignal, "timeout").mockReturnValue(AbortSignal.abort("late"));
    vi.stubGlobal("fetch", (url: string, init: RequestInit) =>
      init.signal?.aborted ? Promise.reject(init.signal.reason) : neverAnswers(url, init),
    );

    await expect(call()).rejects.toBe("late");
    expect(timeout).toHaveBeenCalledWith(TIMEOUT_MS);
  });
});
