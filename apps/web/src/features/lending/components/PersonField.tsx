import { TEXT_LIMITS } from "@money-manager/shared";
import { Autocomplete } from "@/components/Autocomplete.js";
import { usePeopleSuggestions } from "../api.js";

interface PersonFieldProps {
  value: string;
  onChange: (value: string) => void;
  error?: string | undefined;
  disabled?: boolean;
}

/** The person field, with names used before suggested as you type (FR-8.2). */
export function PersonField({ value, onChange, error, disabled = false }: PersonFieldProps) {
  const people = usePeopleSuggestions(value);
  return (
    <Autocomplete
      label="Person"
      placeholder=""
      options={people.map((person) => ({ value: person, label: person }))}
      value={value}
      onChange={onChange}
      error={error}
      disabled={disabled}
      maxLength={TEXT_LIMITS.person}
      hideWhenEmpty
    />
  );
}
