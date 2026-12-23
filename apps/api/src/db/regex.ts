const REGEX_SPECIAL = /[.*+?^${}()|[\]\\]/g;

/** `text` with every regex special character escaped, so it only ever matches itself (DESIGN 9.7). */
export function escapeRegex(text: string): string {
  return text.replace(REGEX_SPECIAL, "\\$&");
}

/** A case-insensitive "contains" filter for user-typed text, safe for any input (DESIGN 9.7). */
export function containsIgnoringCase(text: string): { $regex: string; $options: "i" } {
  return { $regex: escapeRegex(text), $options: "i" };
}

/** A case-insensitive "starts with" filter for user-typed text, safe for any input. */
export function startsWithIgnoringCase(prefix: string): { $regex: string; $options: "i" } {
  return { $regex: `^${escapeRegex(prefix)}`, $options: "i" };
}
