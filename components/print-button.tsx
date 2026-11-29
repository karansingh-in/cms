"use client";

import { useEffect, useState } from "react";
import { isNative } from "@/lib/native";

/** Printing is a browser feature; inside the APK the button would be a dead end. */
export default function PrintButton({ children }: { children: React.ReactNode }) {
  const [native, setNative] = useState(false);
  useEffect(() => setNative(isNative()), []);
  if (native) return null;

  return (
    <button onClick={() => window.print()} className="text-[13px] text-ink-3 underline underline-offset-4">
      {children}
    </button>
  );
}
