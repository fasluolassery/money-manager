import { type CalendarDate, calendarDateSchema, VALIDATION_MESSAGES } from "@money-manager/shared";
import { z } from "zod";
import { ValidationError } from "../errors.js";

/** Where the previous transactions page stopped: its last item's sort values (DESIGN 6.3). */
export type DateCursor = { date: CalendarDate; id: string };
/** Where the previous Trash page stopped: newest deletion first, then `_id` (DESIGN 6.3). */
export type DeletedAtCursor = { deletedAt: Date; id: string };

const objectIdHexSchema = z.string().regex(/^[0-9a-f]{24}$/);
const dateCursorSchema = z.object({ d: calendarDateSchema, i: objectIdHexSchema }).strict();
const deletedAtCursorSchema = z.object({ t: z.iso.datetime(), i: objectIdHexSchema }).strict();

/** An opaque string for `nextCursor`; clients send it back unchanged. */
function encodeCursor(payload: Record<string, string>): string {
  return Buffer.from(JSON.stringify(payload)).toString("base64url");
}

/** A cursor that wasn't made by this file is a `400`, never a database error. */
function decodeCursor<T>(schema: z.ZodType<T>, value: string): T {
  try {
    return schema.parse(JSON.parse(Buffer.from(value, "base64url").toString()));
  } catch {
    throw new ValidationError([{ field: "cursor", message: VALIDATION_MESSAGES.cursor }]);
  }
}

export function encodeDateCursor(cursor: DateCursor): string {
  return encodeCursor({ d: cursor.date, i: cursor.id });
}

export function decodeDateCursor(value: string): DateCursor {
  const parsed = decodeCursor(dateCursorSchema, value);
  return { date: parsed.d, id: parsed.i };
}

export function encodeDeletedAtCursor(cursor: DeletedAtCursor): string {
  return encodeCursor({ t: cursor.deletedAt.toISOString(), i: cursor.id });
}

export function decodeDeletedAtCursor(value: string): DeletedAtCursor {
  const parsed = decodeCursor(deletedAtCursorSchema, value);
  return { deletedAt: new Date(parsed.t), id: parsed.i };
}
