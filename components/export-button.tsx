"use client";

import { useEffect, useState } from "react";
import { learningLog } from "@/lib/markdown";
import { isNative } from "@/lib/native";
import { useData } from "./providers";

/**
 * Browser: a real .md download. App: the clipboard, because a WebView cannot
 * download or print — and one button that always works beats two that sometimes do.
 */
export default function ExportButton() {
  const { doc } = useData();
  const [native, setNative] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => setNative(isNative()), []);

  async function run() {
    const text = learningLog(doc);
    if (native) {
      try {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      } catch {
        /* clipboard can be refused; nothing to say */
      }
      return;
    }
    const url = URL.createObjectURL(new Blob([text], { type: "text/markdown" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "learning-log.md";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <button onClick={run} className="text-[13px] text-ink-3 underline decoration-rule underline-offset-4 hover:text-ink">
      {copied ? "Copied" : "Markdown"}
    </button>
  );
}
