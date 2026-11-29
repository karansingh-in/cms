import { EMPTY_STATE, logCounts, minutesOn, type Doc, type Session } from "./types";

export { logCounts, minutesOn, type Project, type Session, type LogEntry, type Subject, type Module } from "./types";

/** Filled by <Providers> on every Firestore snapshot. Reads stay synchronous so
 *  the screens keep the shape they always had — no render-time awaits. */
let cache: Doc = { state: EMPTY_STATE, logs: [], sessions: [] };
export function setSnapshot(next: Doc) {
  cache = next;
}

const s = () => cache.state;

export const store = {
  running(): Session | undefined {
    return cache.sessions.find((x) => !x.endedAt);
  },
  sessionsOn(day: string) {
    return cache.sessions.filter((x) => x.studyDay === day && x.endedAt);
  },
  sessionsSince(day: string) {
    return cache.sessions.filter((x) => x.studyDay >= day && x.endedAt);
  },

  listTasks() {
    return [...s().tasks].sort((a, b) => (a.dueDay ?? "9999").localeCompare(b.dueDay ?? "9999"));
  },
  listCourses() {
    return s().courses;
  },
  listAssessments() {
    return s().assessments;
  },
  listSemesters() {
    return s().semesters;
  },
  listSelfCourses() {
    return s().selfCourses;
  },
  listProjects() {
    return s().projects;
  },
  listLinks() {
    return s().links;
  },
  listLogs() {
    return cache.logs;
  },
  listSubjects() {
    return s().subjects;
  },
  doneSections(): Set<string> {
    return new Set(s().sections.map((x) => x.key));
  },
  cgpaTarget(): number | null {
    return s().cgpaTarget;
  },
  name(): string {
    return s().name;
  },
};
