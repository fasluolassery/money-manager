import { useId } from "react";

export interface RadioGroupOption {
  value: string;
  label: string;
}

export interface RadioGroupProps {
  label: string;
  options: readonly RadioGroupOption[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

/**
 * One choice from a short list, shown all at once (UI.md 5.3): native radio buttons in a
 * fieldset, so the keyboard and screen readers get the platform's own behaviour.
 */
export function RadioGroup({ label, options, value, onChange, disabled = false }: RadioGroupProps) {
  const name = useId();
  return (
    <fieldset className="flex flex-col gap-1" disabled={disabled}>
      <legend className="mb-1 text-caption text-text-muted">{label}</legend>
      {options.map((option) => (
        <label
          key={option.value}
          className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 text-body text-text hover:bg-surface-muted"
        >
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
            className="size-4 accent-primary"
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  );
}
