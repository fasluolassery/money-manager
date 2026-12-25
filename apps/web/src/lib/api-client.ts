import { ERROR_MESSAGES } from "@money-manager/shared/errors";

const BASE_URL = "/api/v1";
/** How long the app waits for the server before giving up (DESIGN 15.6). */
export const TIMEOUT_MS = 15_000;

export type FieldError = { field: string; message: string };

/** Error thrown for every non-success API response (DESIGN 8.4, 9.6). Classes are allowed for errors. */
export class ApiError extends Error {
  readonly code: string;
  readonly requestId: string | undefined;
  readonly details: FieldError[] | undefined;

  constructor(code: string, message: string, requestId?: string, details?: FieldError[]) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.requestId = requestId;
    this.details = details;
  }
}

/** True when the API rejected a stale edit (DESIGN 4.7, 8.4). */
export function isStaleRecordError(error: unknown): error is ApiError {
  return error instanceof ApiError && error.code === "STALE_RECORD";
}

type Envelope<T> =
  | { success: true; data: T }
  | {
      success: false;
      error: { code: string; message: string; requestId?: string; details?: FieldError[] };
    };

function isEnvelope(value: unknown): value is Envelope<unknown> {
  return typeof value === "object" && value !== null && "success" in value;
}

function isAbortError(error: unknown): boolean {
  // Runtimes differ: browsers often throw DOMException; some throw Error.
  // jsdom's DOMException is not an Error subclass, so check by name.
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    (error as { name: unknown }).name === "AbortError"
  );
}

/**
 * Sends one request to `/api/v1` with the session cookie. Redirects to `/sign-in` on 401. Times
 * out after 15 s with NETWORK_ERROR (DESIGN 15.6); no fetch error text reaches the user (9.6).
 */
async function send(path: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...init,
      credentials: "include",
      signal: controller.signal,
      headers: { "Content-Type": "application/json", ...init.headers },
    });
  } catch (error) {
    // AbortError = our 15 s timeout fired (DESIGN 15.6, UI.md 9.3).
    if (isAbortError(error)) {
      throw new ApiError(
        "NETWORK_ERROR",
        "That took too long. Check your connection and try again.",
      );
    }
    throw new ApiError("NETWORK_ERROR", ERROR_MESSAGES.NETWORK_ERROR);
  } finally {
    clearTimeout(timer);
  }

  if (response.status === 401) {
    window.location.href = "/sign-in";
    throw new ApiError("UNAUTHENTICATED", ERROR_MESSAGES.UNAUTHENTICATED);
  }
  return response;
}

/** Reads the envelope from a response; anything else is INTERNAL_ERROR (DESIGN 9.6). */
async function readEnvelope(response: Response): Promise<Envelope<unknown>> {
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new ApiError("INTERNAL_ERROR", ERROR_MESSAGES.INTERNAL_ERROR);
  }
  if (!isEnvelope(body)) {
    throw new ApiError("INTERNAL_ERROR", ERROR_MESSAGES.INTERNAL_ERROR);
  }
  return body;
}

function toApiError(body: Extract<Envelope<unknown>, { success: false }>): ApiError {
  const { error } = body;
  return new ApiError(error.code, error.message, error.requestId, error.details);
}

/**
 * Fetches from `/api/v1`, unwraps `{ success, data }`, throws `ApiError` on failure (DESIGN 8.4).
 * Redirects to `/sign-in` on 401. Times out after 15 s with NETWORK_ERROR (DESIGN 15.6).
 */
export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const body = await readEnvelope(await send(path, init));
  if (body.success === true) {
    return body.data as T;
  }
  throw toApiError(body);
}

export type DownloadedFile = { blob: Blob; fileName: string };

/** The name a `Content-Disposition: attachment; filename=…` header gives, quoted or not. */
function attachmentName(header: string | null): string | null {
  return header?.match(/filename="?([^";]+)"?/)?.[1] ?? null;
}

/**
 * Downloads a file from `/api/v1` (the backup, FR-10.3): the body as a blob and the server's
 * file name. A failure still comes back in the envelope and throws `ApiError` (DESIGN 8.4).
 */
export async function apiDownload(path: string, fallbackName: string): Promise<DownloadedFile> {
  const response = await send(path, {});
  if (!response.ok) {
    const body = await readEnvelope(response);
    throw body.success === false
      ? toApiError(body)
      : new ApiError("INTERNAL_ERROR", ERROR_MESSAGES.INTERNAL_ERROR);
  }
  const fileName = attachmentName(response.headers.get("Content-Disposition")) ?? fallbackName;
  return { blob: await response.blob(), fileName };
}
