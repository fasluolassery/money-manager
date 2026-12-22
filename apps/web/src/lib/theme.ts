/** The theme choices in Settings (UI.md 4.11); "system" follows the device. */
export const THEME_CHOICES = ["system", "light", "dark"] as const;
export type ThemeChoice = (typeof THEME_CHOICES)[number];

// Read by public/theme-init.js before the app loads, so the first paint has the right theme.
const STORAGE_KEY = "theme";

/** The theme chosen on this device; "system" when none was chosen. */
export function readThemeChoice(): ThemeChoice {
  const stored = localStorage.getItem(STORAGE_KEY);
  return stored === "light" || stored === "dark" ? stored : "system";
}

/** Sets the browser bar colour from the computed --background token, never a hex copy (UI.md 4.11). */
export function applyThemeColor(): void {
  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor === null) return;
  const background = getComputedStyle(document.documentElement).getPropertyValue("--background");
  themeColor.setAttribute("content", background.trim());
}

/** Saves the choice on this device and applies it straight away (UI.md 4.11). */
export function setThemeChoice(choice: ThemeChoice): void {
  if (choice === "system") localStorage.removeItem(STORAGE_KEY);
  else localStorage.setItem(STORAGE_KEY, choice);
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const dark = choice === "dark" || (choice === "system" && prefersDark);
  document.documentElement.classList.toggle("dark", dark);
  applyThemeColor();
}
