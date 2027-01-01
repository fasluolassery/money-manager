import type { DeleteAccountBody, MeResponse, PatchMeBody } from "@money-manager/shared";
import { ERROR_MESSAGES } from "@money-manager/shared/errors";
import {
  type QueryClient,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { ApiError, apiDownload, apiRequest, type FieldError } from "@/lib/api-client.js";
import { handleStaleRecord } from "@/lib/handle-stale-record.js";
import { queryKeys } from "@/lib/query-keys.js";
import { saveFile } from "@/lib/save-file.js";

export const meQuery = queryOptions({
  queryKey: queryKeys.me(),
  queryFn: () => apiRequest<MeResponse>("/me"),
});

/** The signed-in user's name, email and profile settings (DESIGN 6.5). */
export function useMe() {
  return useQuery(meQuery);
}

/**
 * Saves the profile (welcome screen now, Settings later). A profile change refreshes
 * `me`, `home`, `reports`, `bills`, `lending` and `goals`: a new timezone changes what is
 * overdue (DESIGN 8.11). `me` takes the saved profile straight from the response.
 */
export function useUpdateMe() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: PatchMeBody) =>
      apiRequest<MeResponse>("/me", { method: "PATCH", body: JSON.stringify(body) }),
    onSuccess: async (me) => {
      queryClient.setQueryData(queryKeys.me(), me);
      await Promise.all(
        [
          queryKeys.home(),
          queryKeys.reports.all(),
          queryKeys.bills.all(),
          queryKeys.lending.all(),
          queryKeys.goals.all(),
        ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
    },
  });
}

/**
 * Downloads the backup file and saves it to the device (FR-10.3). The server records the
 * download, so `me` and Home refresh to show the new last-backup date (FR-10.5).
 */
export function useDownloadBackup() {
  const queryClient = useQueryClient();
  return useMutation({
    // The server names the file by the user's date; this name is only a fallback.
    mutationFn: () => apiDownload("/me/backup", "outgo-backup.json"),
    onSuccess: async ({ blob, fileName }) => {
      saveFile(blob, fileName);
      toast.success("Backup downloaded");
      await Promise.all(
        [queryKeys.me(), queryKeys.home()].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      );
    },
    onError: (error) => {
      toast.error(saveErrorMessage(error));
    },
  });
}

/**
 * Deletes the account and all its data (FR-10.12). Nothing cached may outlive the account, so
 * on success every query is dropped; the caller then goes to the sign-in screen.
 */
export function useDeleteAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: DeleteAccountBody) =>
      apiRequest<{ deleted: true }>("/me", { method: "DELETE", body: JSON.stringify(body) }),
    onSuccess: () => {
      queryClient.clear();
    },
  });
}

/** The per-field messages of a rejected save, ready to show under the inputs (DESIGN 9.5). */
export function saveErrorFields(error: unknown): FieldError[] {
  return error instanceof ApiError ? (error.details ?? []) : [];
}

/** The message to toast for a failed save: the server's own, or the catalogue's (DESIGN 9.6). */
export function saveErrorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : ERROR_MESSAGES.INTERNAL_ERROR;
}

/**
 * Shows a failed profile save: the stale-edit toast with Reload on a 409 (DESIGN 4.7), the
 * per-field messages under the inputs (DESIGN 9.5), or a toast with the server's message.
 */
export function showProfileSaveError(
  error: unknown,
  queryClient: QueryClient,
  showFieldErrors: (errors: FieldError[]) => void,
  onReload?: () => void,
): void {
  if (handleStaleRecord(error, queryClient, queryKeys.me(), onReload)) return;
  const fields = saveErrorFields(error);
  if (fields.length > 0) showFieldErrors(fields);
  else toast.error(saveErrorMessage(error));
}
