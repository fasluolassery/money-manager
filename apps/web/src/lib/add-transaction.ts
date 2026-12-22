import { createContext, useContext } from "react";

/**
 * Opens the Add sheet from anywhere inside the app shell, e.g. Home's first-run empty state
 * (UI.md 2.3). The shell owns the sheet; everything else only asks it to open.
 */
export const AddTransactionContext = createContext<() => void>(() => {});

export function useOpenAddTransaction(): () => void {
  return useContext(AddTransactionContext);
}
