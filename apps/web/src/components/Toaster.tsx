import { Toaster as Sonner } from "sonner";
import { useDarkTheme } from "@/lib/use-dark-theme.js";

/**
 * Sonner toast container configured per UI.md 7.2:
 * - At the top on phones; top right on laptops, under the page's title and its actions
 * - One toast at a time (visibleToasts=1)
 * - 4s default; 6s when the toast has an action — callers set duration via toast()
 * - Errors stay until dismissed — callers pass duration: Infinity for error toasts
 * - Clickable while a form is open, which otherwise blocks the page behind it
 */
export function Toaster() {
  const dark = useDarkTheme();
  return (
    <Sonner
      theme={dark ? "dark" : "light"}
      position="top-right"
      offset={{ top: 80, right: 24 }}
      mobileOffset={{ top: "calc(1rem + env(safe-area-inset-top, 0px))" }}
      expand={false}
      visibleToasts={1}
      richColors
      closeButton
      toastOptions={{
        duration: 4000,
        classNames: {
          toast:
            "pointer-events-auto text-body font-sans bg-surface border border-border text-text shadow-float rounded-[var(--radius-md)]",
          actionButton: "text-primary font-medium",
          cancelButton: "text-text-muted",
        },
      }}
    />
  );
}
