import { type CalendarDate, calendarDateSchema, VALIDATION_MESSAGES } from "@money-manager/shared";
import { z } from "zod";
import { ValidationError } from "../errors.js";

/** Where the previous page stopped: its last item's sort values (DESIGN 6.3). */
export type DateCursor = { date: CalendarDate; id: string };

const dateCursorSchema = z
  .object({ d: calendarDateSchema, i: z.string().regex(/^[0-9a-f]{24}$/) })
  .strict();

/** An opaque string for `nextCursor`; clients send it back unchanged. */
export function encodeDateCursor(cursor: DateCursor): string {
  return Buffer.from(JSON.stringify({ d: cursor.date, i: cursor.id })).toString("base64url");
}

/** A cursor that wasn't made by `encodeDateCursor` is a `400`, never a database error. */
export function decodeDateCursor(value: string): DateCursor {
  try {
    const parsed = dateCursorSchema.parse(JSON.parse(Buffer.from(value, "base64url").toString()));
    return { date: parsed.d, id: parsed.i };
  } catch {
    throw new ValidationError([{ field: "cursor", message: VALIDATION_MESSAGES.cursor }]);
  }
}
