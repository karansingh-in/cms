"use client";

import { Plus } from "lucide-react";
import { useRef } from "react";
import { addSubject } from "@/lib/actions";
import { confirmed, tap } from "@/lib/haptics";

export default function SubjectSheet({ floating = false }: { floating?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);

  return (
    <>
      <button
        onClick={() => {
          tap("medium");
          dialog.current?.showModal();
        }}
        aria-label="Add subject"
        className={
          floating
            ? "press fixed bottom-[96px] right-6 z-40 grid size-12 place-items-center rounded-full border border-rule bg-ash text-ink-2 shadow-[0_8px_24px_-10px_rgba(0,0,0,0.6)] hover:border-accent hover:text-accent"
            : "press -mr-1 grid size-10 shrink-0 place-items-center rounded-[11px] border border-rule text-ink-2 hover:text-ink"
        }
      >
        <Plus size={floating ? 24 : 18} strokeWidth={1.9} aria-hidden />
      </button>

      <dialog
        ref={dialog}
        className="sheet"
        aria-label="Add subject"
        onClick={(event) => {
          const sheet = dialog.current;
          if (!sheet || event.target !== sheet) return;
          const box = sheet.getBoundingClientRect();
          if (event.clientY < box.top || event.clientX < box.left || event.clientX > box.right) sheet.close();
        }}
      >
        <form
          ref={form}
          action={async (data) => {
            await addSubject(data);
            await confirmed();
            form.current?.reset();
            dialog.current?.close();
          }}
          className="space-y-3"
        >
          <p className="eyebrow">New subject</p>

          <div className="grid grid-cols-[1fr_110px] gap-2">
            <input
              name="name"
              required
              placeholder="Subject name"
              aria-label="Subject name"
              className="w-full rounded-[10px] border border-rule bg-ash px-3 py-3 text-[16px]"
            />
            <input
              name="code"
              required
              placeholder="Code"
              aria-label="Code"
              className="w-full rounded-[10px] border border-rule bg-ash px-3 py-3 text-[16px]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 eyebrow">
              Exam
              <input
                name="examDate"
                type="date"
                required
                className="tabular rounded-[10px] border border-rule bg-ash px-3 py-2.5 text-[15px]"
              />
            </label>
            <label className="flex flex-col gap-1 eyebrow">
              Credits
              <input
                name="credits"
                type="number"
                min={0}
                max={12}
                placeholder="4"
                className="tabular rounded-[10px] border border-rule bg-ash px-3 py-2.5 text-[15px]"
              />
            </label>
          </div>

          <textarea
            name="topics"
            rows={5}
            placeholder="Topics, one per line"
            aria-label="Topics"
            className="w-full resize-none rounded-[10px] border border-rule bg-ash px-3 py-2.5 text-[15px]"
          />

          <button className="press w-full rounded-[10px] bg-ink py-3 text-[15px] font-medium text-paper">Add subject</button>
        </form>
      </dialog>
    </>
  );
}
