import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { ValidationError } from "../errors.js";
import {
  type DateCursor,
  decodeDateCursor,
  decodeDeletedAtCursor,
  encodeDateCursor,
  encodeDeletedAtCursor,
} from "./cursor.js";

const cursor = { date: "2026-11-24", id: "6730f1a2b3c4d5e6f7a8b9c0" } as DateCursor;

describe("date cursors", () => {
  it("round-trips the sort values of the last item on a page", () => {
    expect(decodeDateCursor(encodeDateCursor(cursor))).toEqual(cursor);
  });

  it("round-trips any calendar date and id", () => {
    const hexId = fc.stringMatching(/^[0-9a-f]{24}$/);
    const date = fc
      .date({ min: new Date("2000-01-01"), max: new Date("2099-12-31"), noInvalidDate: true })
      .map((value) => value.toISOString().slice(0, 10));
    fc.assert(
      fc.property(date, hexId, (d, id) => {
        const value = { date: d, id } as DateCursor;
        expect(decodeDateCursor(encodeDateCursor(value))).toEqual(value);
      }),
    );
  });

  it("turns a tampered or made-up cursor into a validation error", () => {
    const forged = Buffer.from(JSON.stringify({ d: { $gt: "" }, i: "x" })).toString("base64url");
    for (const value of ["not-a-cursor", forged, Buffer.from("[]").toString("base64url")]) {
      expect(() => decodeDateCursor(value), value).toThrow(ValidationError);
    }
  });
});

describe("Trash cursors", () => {
  it("[FR-9.26] round-trips the deletion time and id of the last item on a page", () => {
    const value = { deletedAt: new Date("2026-11-24T10:00:00.000Z"), id: cursor.id };
    expect(decodeDeletedAtCursor(encodeDeletedAtCursor(value))).toEqual(value);
  });

  it("refuses a transactions cursor in place of a Trash cursor", () => {
    expect(() => decodeDeletedAtCursor(encodeDateCursor(cursor))).toThrow(ValidationError);
  });
});
