"use client";

import { tap } from "@/lib/haptics";

export default function ConfirmSubmit({
  message,
  label,
  className,
  children,
}: {
  message: string;
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="submit"
      aria-label={label}
      className={className}
      onClick={(event) => {
        tap("medium");
        if (!window.confirm(message)) event.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
