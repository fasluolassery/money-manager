import { ApiError } from "./api-client.js";

const MAX_RETRIES = 2;
/** Asking again can't change these answers. */
const FINAL_CODES = new Set(["NOT_FOUND", "VALIDATION_ERROR"]);

/** Reads retry up to 2 times (DESIGN 8.4), unless the server's answer is final. */
export function shouldRetry(failureCount: number, error: Error): boolean {
  if (error instanceof ApiError && FINAL_CODES.has(error.code)) return false;
  return failureCount < MAX_RETRIES;
}
