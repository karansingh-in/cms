"use client";

import Link from "next/link";
import { ThumbsDown, ThumbsUp } from "lucide-react";
import { collection, doc, onSnapshot, query, setDoc, where } from "firebase/firestore";
import { useEffect, useState } from "react";
import { db } from "@/lib/firebase";
import { studyDay } from "@/lib/day";
import { EMPTY_PAPER_STATE, type Paper, type PaperState } from "@/lib/papers";
import { cachePapers, openPaper } from "@/lib/paper-files";
import { useAuth } from "@/components/providers";

export default function Papers() {
  const { user } = useAuth();
  const [papers, setPapers] = useState<Paper[]>([]);
  const [states, setStates] = useState<Record<string, PaperState>>({});
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    const picks = query(collection(db, "papers"), where("date", "==", studyDay()));
    const stopPapers = onSnapshot(
      picks,
      (snap) => {
        const rows = snap.docs.map((row) => ({ id: row.id, ...(row.data() as Omit<Paper, "id">) }));
        setPapers(rows.sort((a, b) => (b.score ?? 0) - (a.score ?? 0)).slice(0, 5));
        setOffline(snap.metadata.fromCache);
        setLoading(false);
        setError("");
      },
      () => {
        setError("Could not load today's picks.");
        setLoading(false);
      },
    );
    const stopState = onSnapshot(
      collection(db, "users", user.uid, "paperState"),
      (snap) => {
        const next: Record<string, PaperState> = {};
        snap.forEach((row) => {
          next[row.id] = { ...EMPTY_PAPER_STATE, ...(row.data() as Partial<PaperState>) };
        });
        setStates(next);
      },
      () => {},
    );
    return () => {
      stopPapers();
      stopState();
    };
  }, [user]);

  useEffect(() => {
    if (papers.length) cachePapers(papers.map((paper) => ({ id: paper.id, pdfUrl: paper.pdfUrl })));
  }, [papers]);

  async function update(paperId: string, patch: Partial<PaperState>) {
    if (!user) return;
    const current = states[paperId] ?? EMPTY_PAPER_STATE;
    await setDoc(doc(db, "users", user.uid, "paperState", paperId), { ...current, ...patch }, { merge: true });
  }

  return (
    <main className="pt-7">
      <Link href="/library" className="text-[13px] text-ink-3">
        Library
      </Link>
      <h1 className="mt-4 font-display text-[34px] leading-[1.05] tracking-[-0.02em]">Papers</h1>
      <p className="mt-2 text-[13px] text-ink-2">Five picks from yesterday&apos;s arXiv feeds.</p>

      {offline && <p className="mt-4 text-[12px] text-clay">Offline · showing saved picks.</p>}
      {error && <p className="mt-4 text-[13px] text-accent">{error}</p>}

      {loading ? (
        <p className="mt-8 text-[13px] text-ink-3">Loading…</p>
      ) : papers.length === 0 ? (
        <p className="mt-8 text-[14px] text-ink-2">Nothing picked today. The feed runs at 00:30 UTC.</p>
      ) : (
        <ul className="mt-7 space-y-3">
          {papers.map((paper) => {
            const state = states[paper.id] ?? EMPTY_PAPER_STATE;
            return (
              <li key={paper.id} className="tile p-4">
                <p className="text-[10px] uppercase tracking-[0.16em] text-ink-3">
                  {paper.source} · {Number(paper.score ?? 0).toFixed(0)}
                </p>
                <p className="mt-2 font-display text-[20px] leading-[1.2]">{paper.title}</p>
                <p className="mt-1 truncate text-[12px] text-ink-3">{paper.authors.join(", ")}</p>
                <p className="mt-3 text-[13px] leading-relaxed text-ink-2">{paper.whyRead}</p>

                <details className="mt-3">
                  <summary className="press cursor-pointer list-none text-[12px] text-ink-3 underline decoration-rule underline-offset-4">
                    Abstract
                  </summary>
                  <p className="mt-2 text-[13px] leading-relaxed text-ink-2">{paper.abstract}</p>
                </details>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => update(paper.id, { status: state.status === "read" ? "unread" : "read", readAt: new Date().toISOString() })}
                    aria-pressed={state.status === "read"}
                    className={`press rounded-[8px] border px-3 py-1.5 text-[12px] ${
                      state.status === "read" ? "border-accent bg-accent text-paper" : "border-rule text-ink-2"
                    }`}
                  >
                    {state.status === "read" ? "Read" : "Mark read"}
                  </button>
                  <button
                    onClick={() => update(paper.id, { status: state.status === "saved" ? "unread" : "saved" })}
                    aria-pressed={state.status === "saved"}
                    className={`press rounded-[8px] border px-3 py-1.5 text-[12px] ${
                      state.status === "saved" ? "border-accent bg-accent text-paper" : "border-rule text-ink-2"
                    }`}
                  >
                    {state.status === "saved" ? "Saved" : "Save"}
                  </button>
                  <button
                    onClick={() => update(paper.id, { feedback: state.feedback === "up" ? null : "up" })}
                    aria-label="Good recommendation"
                    aria-pressed={state.feedback === "up"}
                    className={`press grid size-8 place-items-center rounded-[8px] border ${
                      state.feedback === "up" ? "border-accent text-accent" : "border-rule text-ink-3"
                    }`}
                  >
                    <ThumbsUp size={14} strokeWidth={1.6} aria-hidden />
                  </button>
                  <button
                    onClick={() => update(paper.id, { feedback: state.feedback === "down" ? null : "down" })}
                    aria-label="Bad recommendation"
                    aria-pressed={state.feedback === "down"}
                    className={`press grid size-8 place-items-center rounded-[8px] border ${
                      state.feedback === "down" ? "border-accent text-accent" : "border-rule text-ink-3"
                    }`}
                  >
                    <ThumbsDown size={14} strokeWidth={1.6} aria-hidden />
                  </button>
                  <button
                    onClick={() => openPaper(paper.id, paper.pdfUrl)}
                    className="press ml-auto text-[12px] text-ink-3 underline decoration-rule underline-offset-4"
                  >
                    PDF
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
