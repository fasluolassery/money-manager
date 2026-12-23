/** A lending record as the API returns it, for the lending screen tests. */
export function lendingResponse(overrides: Record<string, unknown> = {}) {
  return {
    id: "6730f1a2b3c4d5e6f7a8b9f1",
    person: "Rahul",
    direction: "lent",
    amount: 500_000,
    currency: "INR",
    date: "2026-11-01",
    dueDate: "2026-11-20",
    note: null,
    transactionId: "6730f1a2b3c4d5e6f7a8b9d0",
    totalRepaid: 300_000,
    remaining: 200_000,
    status: "overdue",
    settledAt: null,
    repayments: [
      {
        id: "6730f1a2b3c4d5e6f7a8b9c1",
        amount: 100_000,
        date: "2026-11-05",
        transactionId: "6730f1a2b3c4d5e6f7a8b9d1",
      },
      {
        id: "6730f1a2b3c4d5e6f7a8b9c2",
        amount: 200_000,
        date: "2026-11-15",
        transactionId: "6730f1a2b3c4d5e6f7a8b9d2",
      },
    ],
    version: 3,
    ...overrides,
  };
}
