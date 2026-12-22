import { z } from "zod";

/** `GET /home` (DESIGN 6.5). For now only the overall balance, which may be negative (FR-9.16). */
export const homeResponseSchema = z.object({
  balance: z.number().int().brand<"Paise">(),
});

export type HomeResponse = z.infer<typeof homeResponseSchema>;
