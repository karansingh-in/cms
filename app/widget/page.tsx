"use client";

import Link from "next/link";
import Mark from "@/components/mark";
import { useData } from "@/components/providers";
import { dayLabel, daysUntil, studyDay } from "@/lib/day";

const status = (day: string) => {
  const d = daysUntil(day);
  return d === 0 ? "today" : d === 1 ? "tomorrow" : dayLabel(day);
};

/** The same two payloads the Kotlin providers draw, so what you see here is
 *  what lands on the home screen. */
export default function Widget() {
  const { doc } = useData();
  const today = studyDay();
  const { tasks, assessments, selfCourses } = doc.state;

  const due = [
    ...tasks.filter((t) => !t.done && t.dueDay && t.dueDay >= today).map((t) => ({ title: t.title, day: t.dueDay! })),
    ...assessments
      .filter((a) => a.score === null && a.dueDay && a.dueDay >= today)
      .map((a) => ({ title: a.title, day: a.dueDay! })),
  ]
    .sort((a, b) => a.day.localeCompare(b.day))
    .slice(0, 4);

  const course = selfCourses.find((c) => c.done < c.units) ?? selfCourses[0] ?? null;
  const pct = course ? Math.round((course.done / course.units) * 100) : 0;

  return (
    <main className="pt-7">
      <Link href="/settings" className="text-[13px] text-ink-3">
        Settings
      </Link>
      <h1 className="mt-4 font-display text-[32px] leading-[1.05] tracking-[-0.02em]">Widgets</h1>
      <p className="mt-2 max-w-[46ch] text-[13px] leading-relaxed text-ink-2">
        Add either from the Android home screen. Long press, Widgets, Synesis.
      </p>

      <div className="mt-8 space-y-5">
        <section aria-labelledby="due-widget">
          <h2 id="due-widget" className="text-[10px] uppercase tracking-[0.16em] text-ink-3">
            Due
          </h2>
          <div className="mt-2 flex h-[170px] w-[300px] max-w-full flex-col rounded-[20px] bg-ash p-4 ring-1 ring-ink/10">
            <div className="flex items-center gap-2">
              <Mark size={20} />
              <span className="text-[12px]">Upcoming</span>
            </div>
            <ul className="mt-3 flex-1 space-y-2">
              {due.map((d) => (
                <li key={d.title} className="flex items-baseline justify-between gap-3 text-[13px]">
                  <span className="min-w-0 truncate">{d.title}</span>
                  <span className="tabular shrink-0 text-[11px] text-ink-3">{status(d.day)}</span>
                </li>
              ))}
              {due.length === 0 && <li className="text-[13px] text-ink-3">Nothing due.</li>}
            </ul>
          </div>
        </section>

        <section aria-labelledby="course-widget">
          <h2 id="course-widget" className="text-[10px] uppercase tracking-[0.16em] text-ink-3">
            Self-study
          </h2>
          <div className="mt-2 flex h-[170px] w-[300px] max-w-full flex-col rounded-[20px] bg-ash p-4 ring-1 ring-ink/10">
            <div className="flex items-center gap-2">
              <Mark size={20} />
              <span className="text-[12px]">Current course</span>
            </div>
            {course ? (
              <>
                <p className="mt-4 truncate font-display text-[21px] leading-tight">{course.title}</p>
                <p className="mt-1 truncate text-[11px] text-ink-3">{course.source}</p>
                <div className="mt-auto">
                  <div className="h-[3px] overflow-hidden rounded-full bg-rule">
                    <div className="h-full bg-accent" style={{ width: `${pct}%` }} />
                  </div>
                  <p className="tabular mt-1.5 text-[11px] text-ink-3">
                    {course.done}/{course.units} · {pct}%
                  </p>
                </div>
              </>
            ) : (
              <p className="mt-4 text-[13px] text-ink-3">No active course.</p>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
