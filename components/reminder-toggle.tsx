"use client";

import { useEffect, useState } from "react";
import { isNative, remindersOn, setReminders } from "@/lib/native";

type State = "unknown" | "off" | "on" | "denied";

export default function ReminderToggle() {
  const [state, setState] = useState<State>("unknown");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isNative()) return setState("denied");
    remindersOn()
      .then((on) => setState(on ? "on" : "off"))
      .catch(() => setState("off"));
  }, []);

  async function toggle() {
    setBusy(true);
    try {
      const on = await setReminders(state !== "on");
      setState(on ? "on" : "off");
    } catch {
      setState("off");
    } finally {
      setBusy(false);
    }
  }

  const label = !isNative()
    ? "Only in the app"
    : state === "on"
      ? "On"
      : state === "unknown"
        ? "…"
        : "Off";

  return (
    <div className="flex items-center justify-between border-b border-rule py-3.5">
      <div>
        <p className="text-[15px]">Reminders</p>
        <p className="mt-0.5 text-[12px] text-ink-3">01:00 daily · Sunday 19:00</p>
      </div>

      <button
        onClick={toggle}
        disabled={busy || !isNative() || state === "unknown"}
        aria-pressed={state === "on"}
        className={`press rounded-full border px-3.5 py-1.5 text-[13px] disabled:opacity-50 ${
          state === "on" ? "border-accent/60 bg-accent/15 text-accent" : "border-rule text-ink-2"
        }`}
      >
        {label}
      </button>
    </div>
  );
}
