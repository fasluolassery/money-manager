/**
 * Query key factory (DESIGN 8.11). All keys shaped [feature, ...scope].
 * Keys are never written inline — always use this factory.
 */
export const queryKeys = {
  health: () => ["health"] as const,
  session: () => ["session"] as const,
  me: () => ["me"] as const,
  home: () => ["home"] as const,
  payees: () => ["payees"] as const,
  payeeSearch: (q: string) => ["payees", q] as const,
  transactions: {
    all: () => ["transactions"] as const,
    list: (filters: unknown) => ["transactions", "list", filters] as const,
    pages: (filters: object = {}) => ["transactions", "pages", filters] as const,
    trash: () => ["transactions", "trash"] as const,
  },
  reports: {
    all: () => ["reports"] as const,
    summary: (month: string, includeLending: boolean) =>
      ["reports", "summary", month, includeLending] as const,
    trend: (includeLending: boolean) => ["reports", "trend", includeLending] as const,
    comparison: (month: string, includeLending: boolean) =>
      ["reports", "comparison", month, includeLending] as const,
  },
  categories: {
    all: () => ["categories"] as const,
  },
  bills: {
    all: () => ["bills"] as const,
    list: () => ["bills", "list"] as const,
    detail: (id: string) => ["bills", "detail", id] as const,
  },
  goals: {
    all: () => ["goals"] as const,
    list: (status: string | undefined) => ["goals", "list", status ?? "all"] as const,
    detail: (id: string) => ["goals", "detail", id] as const,
  },
  lending: {
    all: () => ["lending"] as const,
    list: (direction: string, status: string) => ["lending", "list", direction, status] as const,
    detail: (id: string) => ["lending", "detail", id] as const,
    people: (q: string) => ["lending", "people", q] as const,
  },
  people: {
    all: () => ["people"] as const,
  },
};
