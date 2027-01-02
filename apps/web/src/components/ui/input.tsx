import * as React from "react";
import { useFocusWhenRefused } from "@/lib/use-focus-when-refused.js";
import { cn } from "@/lib/utils.js";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    const inputRef = React.useRef<HTMLInputElement>(null);
    React.useImperativeHandle(ref, () => inputRef.current as HTMLInputElement);
    useFocusWhenRefused(inputRef, props.disabled === true, props["aria-invalid"] === true);
    return (
      <input
        type={type}
        className={cn(
          "flex h-11 w-full rounded-md border border-border bg-surface px-3 py-2 text-body text-text",
          "placeholder:text-text-muted",
          "focus-visible:outline-none focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary",
          "disabled:cursor-not-allowed disabled:opacity-50",
          "aria-invalid:border-alert aria-invalid:ring-alert",
          className,
        )}
        ref={inputRef}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

export { Input };
