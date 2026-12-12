import * as React from "react";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  // eslint-disable-next-line react/prop-types
  ({ className = "", ...props }, ref) => {
    return (
      <input
        ref={ref}
        className={`inline-flex h-9 w-full rounded-md border border-black/15 dark:border-white/15 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-black dark:text-white placeholder:text-black/40 dark:placeholder:text-white/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/20 dark:focus-visible:ring-white/20 ${className}`}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

