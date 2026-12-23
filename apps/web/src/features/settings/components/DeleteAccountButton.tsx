import { DELETE_ACCOUNT_PHRASE } from "@money-manager/shared";
import { useId, useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ConfirmDialog.js";
import { Button } from "@/components/ui/button.js";
import { Input } from "@/components/ui/input.js";
import { Label } from "@/components/ui/label.js";
import { saveErrorMessage, useDeleteAccount, useDownloadBackup } from "@/features/users/api.js";

/**
 * The dialog's middle: a suggestion to download a backup first, then the phrase to type
 * (FR-10.12, UI.md 7.1).
 */
function DeleteAccountFields({
  phrase,
  onPhrase,
}: {
  phrase: string;
  onPhrase: (value: string) => void;
}) {
  const inputId = useId();
  const download = useDownloadBackup();
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col items-start gap-2">
        <p className="text-body text-text-muted">
          You might want to download a backup first. It can't be recovered afterwards.
        </p>
        <Button
          type="button"
          variant="secondary"
          busy={download.isPending}
          onClick={() => download.mutate()}
        >
          Download backup
        </Button>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={inputId}>Confirmation phrase</Label>
        <Input
          id={inputId}
          value={phrase}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          onChange={(event) => onPhrase(event.target.value)}
        />
      </div>
    </div>
  );
}

/**
 * Settings → Danger zone → Delete account (FR-10.12, UI.md 3.7). Deletes the account and all its
 * data only once "delete my account" is typed exactly, then goes to the sign-in screen.
 */
export function DeleteAccountButton() {
  const [open, setOpen] = useState(false);
  const [phrase, setPhrase] = useState("");
  const navigate = useNavigate();
  const remove = useDeleteAccount();

  function changeOpen(next: boolean) {
    setOpen(next);
    if (!next) setPhrase("");
  }

  function confirm() {
    remove.mutate(
      { confirmation: DELETE_ACCOUNT_PHRASE },
      {
        onSuccess: () => {
          toast.success("Account deleted");
          void navigate("/sign-in", { replace: true });
        },
        onError: (error) => toast.error(saveErrorMessage(error)),
      },
    );
  }

  return (
    <>
      <Button
        type="button"
        variant="danger-ghost"
        className="justify-start px-2"
        onClick={() => setOpen(true)}
      >
        Delete account
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={changeOpen}
        title="Delete your account?"
        description={`Type '${DELETE_ACCOUNT_PHRASE}' to permanently delete your account and all your data.`}
        confirmLabel="Delete account"
        confirmDisabled={phrase !== DELETE_ACCOUNT_PHRASE || remove.isPending}
        stayOpen
        onConfirm={confirm}
      >
        <DeleteAccountFields phrase={phrase} onPhrase={setPhrase} />
      </ConfirmDialog>
    </>
  );
}
