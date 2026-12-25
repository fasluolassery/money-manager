import { useState } from "react";

const STORAGE_KEY = "sidebar";
const COLLAPSED = "collapsed";

/** Whether the laptop's sidebar shows only icons, remembered on this device (FR-12.1, UI.md 3.8). */
export function useSidebarCollapsed() {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(STORAGE_KEY) === COLLAPSED);
  function toggle() {
    const next = !collapsed;
    localStorage.setItem(STORAGE_KEY, next ? COLLAPSED : "open");
    setCollapsed(next);
  }
  return { collapsed, toggle };
}
