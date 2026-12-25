import pino from "pino";
import type { Config } from "./config.js";

/** Duplicate-key messages quote the value that clashed, such as a name (DESIGN 9.4). */
const withoutValues = (text: string | undefined) => text?.replace(/dup key: \{[^\n]*/g, "dup key");

/**
 * What a log line keeps of an error: its type, message and stack. A driver error's other fields
 * can hold parts of the document, so they are left out (DESIGN 9.4).
 */
export function serializeError(error: unknown) {
  if (!(error instanceof Error)) return { type: typeof error };
  return {
    type: error.name,
    message: withoutValues(error.message),
    stack: withoutValues(error.stack),
  };
}

/** Errors are logged under either name; pino itself only understands `err`. */
export const LOG_SERIALIZERS = {
  err: serializeError,
  error: serializeError,
  reason: serializeError,
};

export function createLogger(config: Config): pino.Logger {
  return pino({ level: config.LOG_LEVEL, serializers: LOG_SERIALIZERS });
}
