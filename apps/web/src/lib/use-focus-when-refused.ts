import { type RefObject, useEffect, useRef } from "react";

const isInvalid = (element: Element | null) => element?.getAttribute("aria-invalid") === "true";

/**
 * Saving disables a form's fields, and a disabled field loses focus. When the save is refused
 * because of this field, focus comes back to it, so I can correct it straight away (UI.md 7.3).
 * Of several refused fields, the first keeps the focus.
 */
export function useFocusWhenRefused(
  ref: RefObject<HTMLInputElement | null>,
  disabled: boolean,
  invalid: boolean,
) {
  const wasDisabled = useRef(disabled);
  useEffect(() => {
    const refused = wasDisabled.current && !disabled && invalid;
    wasDisabled.current = disabled;
    if (refused && !isInvalid(document.activeElement)) ref.current?.focus();
  }, [ref, disabled, invalid]);
}
