import { useSyncExternalStore } from "react";

const root = document.documentElement;

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(root, { attributeFilter: ["class"] });
  return () => observer.disconnect();
}

/** Whether the dark theme is showing, for a library that styles itself (UI.md 4.11). */
export const useDarkTheme = () =>
  useSyncExternalStore(subscribe, () => root.classList.contains("dark"));
