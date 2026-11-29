"use client";

import { signInWithEmailAndPassword, sendPasswordResetEmail } from "firebase/auth";
import { useState } from "react";
import { auth } from "@/lib/firebase";

export default function Login() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(formData: FormData) {
    setBusy(true);
    setError("");
    try {
      await signInWithEmailAndPassword(
        auth,
        String(formData.get("email") ?? "").trim(),
        String(formData.get("password") ?? ""),
      );
    } catch {
      setError("That email and password do not match.");
    } finally {
      setBusy(false);
    }
  }

  async function reset() {
    const email = (document.querySelector<HTMLInputElement>('input[name="email"]')?.value ?? "").trim();
    if (!email) return setError("Enter your email first.");
    try {
      await sendPasswordResetEmail(auth, email);
      setSent(true);
    } catch {
      setError("Could not send a reset email.");
    }
  }

  return (
    <main className="flex min-h-dvh flex-col justify-center pb-24">
      <h1 className="font-display text-[36px] leading-[1.05] tracking-[-0.02em]">Synesis</h1>
      <p className="mt-2 text-[14px] text-ink-2">Private. One account, one person.</p>

      <form action={submit} className="mt-8">
        <label htmlFor="email" className="text-[10px] uppercase tracking-[0.16em] text-ink-3">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          required
          className="mt-2 w-full rounded-[10px] border border-rule bg-paper px-3 py-3 text-[16px]"
        />

        <label htmlFor="password" className="mt-4 block text-[10px] uppercase tracking-[0.16em] text-ink-3">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="mt-2 w-full rounded-[10px] border border-rule bg-paper px-3 py-3 text-[16px]"
        />

        {error && <p className="mt-3 text-[13px] text-accent">{error}</p>}
        {sent && <p className="mt-3 text-[13px] text-ink-2">Reset email sent.</p>}

        <button
          disabled={busy}
          className="press mt-5 w-full rounded-[10px] bg-ink py-3.5 text-[14px] font-medium text-paper disabled:opacity-50"
        >
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>

      <button onClick={reset} className="press mt-4 self-start text-[12px] text-ink-3 underline decoration-rule underline-offset-4">
        Forgot password?
      </button>
    </main>
  );
}
