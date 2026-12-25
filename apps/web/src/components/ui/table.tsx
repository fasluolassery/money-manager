import type * as React from "react";
import { cn } from "@/lib/utils.js";

/** shadcn/ui's Table with the app's tokens (UI.md 5.5): only the parts a screen uses. */
function Table({ className, ...props }: React.ComponentProps<"table">) {
  return <table className={cn("w-full text-left text-body text-text", className)} {...props} />;
}

function TableHeader(props: React.ComponentProps<"thead">) {
  return <thead {...props} />;
}

function TableBody(props: React.ComponentProps<"tbody">) {
  return <tbody {...props} />;
}

function TableRow({ className, ...props }: React.ComponentProps<"tr">) {
  return <tr className={cn("border-t border-border", className)} {...props} />;
}

function TableHead({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th className={cn("px-3 py-2 text-label font-medium text-text-muted", className)} {...props} />
  );
}

function TableCell({ className, ...props }: React.ComponentProps<"td">) {
  return <td className={cn("px-3 py-1.5", className)} {...props} />;
}

export { Table, TableBody, TableCell, TableHead, TableHeader, TableRow };
