import { z } from "zod";
import { CURRENCY } from "../money.js";
import {
  calendarDateSchema,
  openingBalanceSchema,
  timezoneSchema,
  VALIDATION_MESSAGES,
  versionSchema,
} from "./common.js";

/** `GET /me` and `PATCH /me` response: name, email and the profile settings (DESIGN 6.5, 6.6). */
export const meResponseSchema = z.object({
  name: z.string(),
  email: z.string(),
  timezone: timezoneSchema,
  openingBalance: openingBalanceSchema,
  openingBalanceDate: calendarDateSchema,
  currency: z.literal(CURRENCY),
  lastBackupAt: z.iso.datetime().nullable(),
  onboardedAt: z.iso.datetime().nullable(),
  version: versionSchema,
});

/**
 * `PATCH /me` body (DESIGN 7.2). Continue sends the timezone, balance and date; Skip sends the
 * timezone only. The balance and its date go together. "Not in the future" needs the user's
 * timezone, so the API checks it against today's date there (FR-9.3).
 */
export const patchMeBodySchema = z
  .object({
    version: versionSchema,
    timezone: timezoneSchema,
    openingBalance: openingBalanceSchema.optional(),
    openingBalanceDate: calendarDateSchema.optional(),
  })
  .strict()
  .superRefine((body, ctx) => {
    if (body.openingBalance !== undefined && body.openingBalanceDate === undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["openingBalanceDate"],
        message: VALIDATION_MESSAGES.date,
      });
    }
    if (body.openingBalanceDate !== undefined && body.openingBalance === undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["openingBalance"],
        message: VALIDATION_MESSAGES.amountMissing,
      });
    }
  });

/** The phrase that confirms account deletion, typed exactly (FR-10.12, UI.md 9). */
export const DELETE_ACCOUNT_PHRASE = "delete my account";

/** `DELETE /me` body: the confirmation phrase, exactly (FR-10.12, DESIGN 6.5). */
export const deleteAccountBodySchema = z
  .object({
    confirmation: z.literal(DELETE_ACCOUNT_PHRASE, {
      error: VALIDATION_MESSAGES.deleteAccountPhrase,
    }),
  })
  .strict();

/** `DELETE /me` answer: the account and all its data are gone. */
export const deletedAccountResponseSchema = z.object({ deleted: z.literal(true) });

export type MeResponse = z.infer<typeof meResponseSchema>;
export type DeleteAccountBody = z.infer<typeof deleteAccountBodySchema>;
export type PatchMeBody = z.infer<typeof patchMeBodySchema>;
