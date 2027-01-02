import { TEXT_LIMITS } from "@money-manager/shared";
import { Autocomplete } from "@/components/Autocomplete.js";
import { usePayeeSuggestions } from "../api.js";

interface PayeeFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string | undefined;
  disabled?: boolean;
  row?: boolean;
}

/** The payee field, with payees used before suggested under it as you type (FR-4.13). */
export function PayeeField(props: PayeeFieldProps) {
  const { label, value, onChange, error, disabled = false, row } = props;
  const payees = usePayeeSuggestions(value);
  return (
    <Autocomplete
      label={label}
      placeholder={row ? "Add a name" : ""}
      row={row}
      options={payees.map((payee) => ({ value: payee, label: payee }))}
      value={value}
      onChange={onChange}
      error={error}
      disabled={disabled}
      maxLength={TEXT_LIMITS.payee}
      hideWhenEmpty
    />
  );
}
