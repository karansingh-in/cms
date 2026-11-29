import type { Doc } from "./types";

const MONTH = (key: string) =>
  new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" }).format(new Date(`${key}-15T12:00:00Z`));

/** The same document the server used to stream; now built in the browser. */
export function learningLog({ state, logs }: Doc): string {
  const months = new Map<string, typeof logs>();
  for (const entry of logs) {
    const key = entry.day.slice(0, 7);
    months.set(key, [...(months.get(key) ?? []), entry]);
  }

  const body = [...months.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([key, entries]) => {
      const lines = entries.map((e) => `- ${e.day} · ${e.category} - ${e.text}${e.link ? ` - [link](${e.link})` : ""}`);
      return `## ${MONTH(key)}\n\n${lines.join("\n")}`;
    })
    .join("\n\n");

  const study = state.selfCourses.length
    ? `\n## Self-study\n\n${state.selfCourses
        .map((c) => `- ${c.title} (${c.code}) - ${c.done}/${c.units} · ${c.source}${c.link ? ` - ${c.link}` : ""}`)
        .join("\n")}\n`
    : "";

  return `# Learning log\n\n${body || "Nothing logged yet."}\n${study}`;
}
