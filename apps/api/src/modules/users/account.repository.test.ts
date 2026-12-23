import { describe, expect, it } from "vitest";
import { listCollectionRegistrations } from "../../db/indexes.js";
import { APP_COLLECTIONS } from "./account.repository.js";

describe("APP_COLLECTIONS", () => {
  it("[FR-10.12] [D-02] lists every registered app collection, so deletion leaves none behind", () => {
    const registered = listCollectionRegistrations().map((registration) => registration.name);
    expect([...APP_COLLECTIONS].sort()).toEqual([...registered].sort());
  });
});
