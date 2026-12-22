import { z } from "zod";

/** How often a bill repeats (FR-7.2). */
export const BILL_FREQUENCIES = ["monthly", "quarterly"] as const;
export const billFrequencySchema = z.enum(BILL_FREQUENCIES);
export type BillFrequency = z.infer<typeof billFrequencySchema>;

/** Where a bill stands today (FR-7.8, FR-7.9, FR-7.16). */
export const BILL_STATUSES = ["paused", "overdue", "upcoming", "later"] as const;
export type BillStatus = (typeof BILL_STATUSES)[number];
