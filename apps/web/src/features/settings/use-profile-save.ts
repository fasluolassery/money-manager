import type { PatchMeBody } from "@money-manager/shared";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { showProfileSaveError, useUpdateMe } from "@/features/users/api.js";
import type { FieldError } from "@/lib/api-client.js";

/**
 * Saves a Settings change to the profile (DESIGN 6.5 `PATCH /me`): "Settings saved" on success
 * (UI.md 9); errors are shown as on the welcome screen (DESIGN 9.5, 9.6).
 */
export function useProfileSave(showFieldErrors: (errors: FieldError[]) => void) {
  const queryClient = useQueryClient();
  const updateMe = useUpdateMe();

  function save(body: PatchMeBody, onSaved?: () => void) {
    updateMe.mutate(body, {
      onSuccess: () => {
        toast.success("Settings saved");
        onSaved?.();
      },
      onError: (error) => showProfileSaveError(error, queryClient, showFieldErrors, onSaved),
    });
  }

  return { save, isSaving: updateMe.isPending };
}
