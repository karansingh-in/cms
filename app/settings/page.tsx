"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { setName, setTheme, signOutAction } from "@/lib/actions";
import { dayLabel } from "@/lib/day";
import { writeAll } from "@/lib/db";
import { parseBackup } from "@/lib/import";
import { applyTheme, currentTheme } from "@/lib/theme";
import ReminderToggle from "@/components/reminder-toggle";
import { useAuth, useData } from "@/components/providers";
import { cellularAllowed, setCellularAllowed } from "@/lib/paper-files";
import { store } from "@/lib/store";

export default function Settings() {
  useData();
  const { user } = useAuth();
  const file = useRef<HTMLInputElement>(null);
  const [theme, setLocalTheme] = useState(currentTheme());
  const [message, setMessage] = useState("");
  const [cellular, setCellular] = useState(cellularAllowed());

  const rows = [
    ["Account", user?.email ?? "Signed in"],
    ["Timezone", "Asia/Kolkata"],
    ["Day rolls at", "01:30"],
    ["Storage", "Firebase"],
  ];

  async function importFile(chosen: File) {
    try {
      const { state, logs, sessions } = parseBackup(await chosen.text());
      if (!window.confirm("Replace everything stored in this account with the file?")) return;
      await writeAll(state, logs, sessions);
      setMessage("Imported.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Could not read that file.");
    }
  }

  return (
    <main className="pt-7">
      <h1 className="font-display text-[34px] leading-[1.05] tracking-[-0.02em]">Settings</h1>

      <section className="mt-8" aria-labelledby="you">
        <h2 id="you" className="text-[10px] uppercase tracking-[0.16em] text-ink-3">
          You
        </h2>
        <form
          action={(data) => setName(data)}
          className="mt-2 flex gap-2"
        >
          <input
            name="name"
            defaultValue={store.name()}
            placeholder="Your name"
            aria-label="Your name"
            className="min-w-0 flex-1 rounded-[10px] border border-rule bg-ash px-3 py-2.5 text-[14px]"
          />
          <button className="press rounded-[10px] border border-rule px-4 text-[13px] text-ink-2">Save</button>
        </form>
      </section>

      <section className="mt-8" aria-labelledby="appearance">
        <h2 id="appearance" className="text-[10px] uppercase tracking-[0.16em] text-ink-3">
          Appearance
        </h2>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {[
            { value: "light" as const, label: "Paper" },
            { value: "dark" as const, label: "Black" },
          ].map((option) => {
            const active = theme === option.value;
            return (
              <button
                key={option.value}
                aria-pressed={active}
                onClick={() => {
                  applyTheme(option.value);
                  setTheme(option.value);
                  setLocalTheme(option.value);
                }}
                className={`press w-full rounded-[10px] border py-3 text-[14px] ${
                  active ? "border-ink bg-ink text-paper" : "border-rule text-ink-2"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </section>

      <section className="mt-8" aria-labelledby="alerts">
        <h2 id="alerts" className="text-[10px] uppercase tracking-[0.16em] text-ink-3">
          Alerts
        </h2>
        <div className="mt-1">
          <ReminderToggle />
        </div>
      </section>

      <dl className="mt-8">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between border-b border-rule py-3.5">
            <dt className="text-[14px] text-ink-2">{label}</dt>
            <dd className="max-w-[60%] truncate text-[14px]">{value}</dd>
          </div>
        ))}
      </dl>

      <Link
        href="/widget"
        className="press mt-8 flex items-center justify-between border-y border-rule py-3.5 text-[14px]"
      >
        Home screen widgets
        <span className="text-[12px] text-ink-3">Preview</span>
      </Link>

      <section className="mt-8" aria-labelledby="exams">
        <h2 id="exams" className="text-[10px] uppercase tracking-[0.16em] text-ink-3">
          Exam dates
        </h2>
        <ul className="mt-1">
          {store.listSubjects().map((s) => (
            <li key={s.id} className="flex items-baseline justify-between border-b border-rule py-3.5">
              <span className="min-w-0 truncate text-[14px]">{s.name}</span>
              <span className="tabular shrink-0 text-[13px] text-ink-2">{dayLabel(s.examDate)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8" aria-labelledby="data">
        <h2 id="data" className="text-[10px] uppercase tracking-[0.16em] text-ink-3">
          Data
        </h2>
        <button
          onClick={() => file.current?.click()}
          className="press mt-2 w-full rounded-[10px] border border-rule py-3 text-[14px] text-ink-2"
        >
          Import old data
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
        {message && <p className="mt-2 text-[12px] text-ink-3">{message}</p>}

        <button
          onClick={() => {
            setCellularAllowed(!cellular);
            setCellular(!cellular);
          }}
          aria-pressed={cellular}
          className="press mt-4 flex w-full items-center justify-between border-t border-rule py-3.5 text-left text-[14px] text-ink-2"
        >
          Download PDFs on cellular
          <span className={cellular ? "text-accent" : "text-ink-3"}>{cellular ? "On" : "Off"}</span>
        </button>
      </section>

      <form
        action={async () => {
          if (window.confirm("Sign out? Signing back in needs a connection.")) await signOutAction();
        }}
        className="mt-10"
      >
        <button className="press w-full rounded-[10px] border border-rule py-3 text-[14px]">Sign out</button>
      </form>
    </main>
  );
}
