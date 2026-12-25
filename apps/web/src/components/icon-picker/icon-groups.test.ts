import { ICON_NAMES } from "@money-manager/shared/icons";
import { describe, expect, it } from "vitest";
import { ICON_GROUPS } from "./icon-groups.js";

describe("ICON_GROUPS", () => {
  it("[FR-5.3] offers every icon exactly once", () => {
    const offered = ICON_GROUPS.flatMap((group) => group.icons);
    expect([...offered].sort()).toEqual([...ICON_NAMES].sort());
  });
});
