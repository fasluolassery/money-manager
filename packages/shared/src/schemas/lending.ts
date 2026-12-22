import { z } from "zod";

/** Whether I lent the money (they owe me) or borrowed it (I owe them), FR-8.1. */
export const LENDING_DIRECTIONS = ["lent", "borrowed"] as const;
export const lendingDirectionSchema = z.enum(LENDING_DIRECTIONS);
export type LendingDirection = z.infer<typeof lendingDirectionSchema>;
