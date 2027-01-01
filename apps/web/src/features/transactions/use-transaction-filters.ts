import { type TransactionFilters, transactionFilterFields } from "@money-manager/shared";
import { useMemo } from "react";
import { useSearchParams } from "react-router";

const KEYS = ["from", "to", "categoryId", "q"] as const;
type FilterKey = (typeof KEYS)[number];

/** One URL value as a filter; a value the API wouldn't take is ignored, never sent. */
function readFilter(key: FilterKey, raw: string | null) {
  if (raw === null) return undefined;
  const parsed = transactionFilterFields[key].safeParse(raw);
  return parsed.success ? parsed.data : undefined;
}

/**
 * The list's filters, kept in the URL's search params so a refresh or a shared link keeps them
 * (FR-5.10, DESIGN 8.3). An end date before the start date is dropped.
 */
export function useTransactionFilters() {
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => {
    const read: TransactionFilters = {};
    for (const key of KEYS) {
      const value = readFilter(key, params.get(key));
      if (value !== undefined) Object.assign(read, { [key]: value });
    }
    if (read.from !== undefined && read.to !== undefined && read.to < read.from) delete read.to;
    return read;
  }, [params]);

  const change = (changes: Partial<Record<FilterKey, string | undefined>>) =>
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        for (const [key, value] of Object.entries(changes)) {
          if (value === undefined || value === "") next.delete(key);
          else next.set(key, value);
        }
        return next;
      },
      { replace: true },
    );
  const clear = () =>
    change({ from: undefined, to: undefined, categoryId: undefined, q: undefined });
  const active = Object.keys(filters).length > 0;
  return { filters, change, clear, active };
}

export type FilterState = ReturnType<typeof useTransactionFilters>;
