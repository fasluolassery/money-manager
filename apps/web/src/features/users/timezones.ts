import { currentTimezoneName, DEFAULT_TIMEZONE, isTimezone } from "@money-manager/shared";

/** The timezone the device reports, or `Asia/Kolkata` when it reports none we recognise. */
export function detectTimezone(): string {
  const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return isTimezone(detected) ? currentTimezoneName(detected) : DEFAULT_TIMEZONE;
}

/** Every timezone the browser knows, A to Z, always including `chosen` and `Asia/Kolkata`. */
export function listTimezones(chosen: string): string[] {
  const known = Intl.supportedValuesOf("timeZone").map(currentTimezoneName);
  return [...new Set([...known, DEFAULT_TIMEZONE, chosen])].sort();
}
