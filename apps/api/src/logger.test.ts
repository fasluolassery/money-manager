import { describe, expect, it } from "vitest";
import { serializeError } from "./logger.js";

describe("serializeError", () => {
  it("[FR-10.11] keeps the type, message and stack", () => {
    const logged = serializeError(new TypeError("broken"));
    expect(logged).toMatchObject({ type: "TypeError", message: "broken" });
    expect(logged.stack).toContain("logger.test");
  });

  it("[FR-10.11] drops what a database error says about the document", () => {
    const error = Object.assign(
      new Error('E11000 duplicate key index: userId_nameLower dup key: { nameLower: "secret" }'),
      { keyValue: { nameLower: "secret" }, errInfo: { details: "secret" } },
    );
    expect(JSON.stringify(serializeError(error))).not.toContain("secret");
  });

  it("[FR-10.11] never logs a thrown value that isn't an error", () => {
    expect(serializeError("secret")).toEqual({ type: "string" });
  });
});
