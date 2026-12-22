/**
 * Exactly one emoji grapheme (Spec Rule 5, FR-5.3, UI.md 5.4). Rejects letters and CJK.
 * One home for the rule, so the emoji picker and the API agree (DESIGN 15.2).
 */
export function isExactlyOneEmoji(text: string): boolean {
  if (!text) return false;
  const segments = [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text)];
  if (segments.length !== 1) return false;
  const grapheme = segments[0]?.segment ?? "";
  if (/\p{Extended_Pictographic}/u.test(grapheme)) return true;
  // Flag pairs (regional indicators) and keycaps (1️⃣)
  if (/^\p{Regional_Indicator}{2}$/u.test(grapheme)) return true;
  return /^[0-9#*]\uFE0F?\u20E3$/u.test(grapheme);
}
