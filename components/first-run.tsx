"use client";

import { useRef, useState } from "react";
import { writeAll } from "@/lib/db";
import { parseBackup } from "@/lib/import";
import { seedState } from "@/lib/types";

/**
 * Only ever shown on an account with no state document. Import wins over seeding,
 * so the bundled syllabus can never land twice under two different ids.
 */
export default function FirstRun() {
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function startFresh() {
    setBusy(true);
    setError("");
    try {
      await writeAll(seedState(), [], []);
    } catch {
      setError("Could not reach Firestore. Check the connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function importFile(chosen: File) {
    setBusy(true);
    setError("");
    try {
      const { state, logs, sessions } = parseBackup(await chosen.text());
      await writeAll(state, logs, sessions);
    } catch (e) {
      setError(e instanceof Error ? e.message : "That file could not be read.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-dvh flex-col justify-center pb-24">
      <h1 className="font-display text-[34px] leading-[1.05] tracking-[-0.02em]">Start here.</h1>
      <p className="mt-3 max-w-[42ch] text-[14px] leading-relaxed text-ink-2">
        This account is empty. Bring across what you already had, or begin with the bundled syllabus.
      </p>

      <button
        onClick={() => file.current?.click()}
        disabled={busy}
        className="press mt-8 w-full rounded-[10px] bg-ink py-3.5 text-[14px] font-medium text-paper disabled:opacity-50"
      >
        Import my old data
      </button>
      <input
        ref={file}
        type="file"
        accept="application/json,.json"
        className="sr-only"
        onChange={(event) => {
          const chosen = event.target.files?.[0];
          if (chosen) importFile(chosen);
        }}
      />

      <button
        onClick={startFresh}
        disabled={busy}
        className="press mt-2 w-full rounded-[10px] border border-rule py-3.5 text-[14px] text-ink-2 disabled:opacity-50"
      >
        Start fresh
      </button>

      <p className="mt-4 text-[12px] leading-relaxed text-ink-3">
        The file is your old <span className="tabular">.data/db.json</span>. Importing replaces anything stored here.
      </p>
      {error && <p className="mt-3 text-[13px] text-accent">{error}</p>}
    </main>
  );
}
