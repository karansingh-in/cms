import { EMPTY_STATE, type Doc, type LogEntry, type Session, type State } from "./types";

const ARRAYS = ["tasks", "courses", "assessments", "semesters", "selfCourses", "projects", "links", "subjects", "sections"] as const;

/**
 * The old `.data/db.json`, validated enough that a wrong file cannot wipe a real dataset.
 * Every field is optional: a backup written before a feature existed still imports.
 */
export function parseBackup(text: string): Doc {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("That file is not JSON.");
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("That is not a Synesis backup.");

  const data = raw as Record<string, unknown>;
  const known = [...ARRAYS, "logs", "sessions", "name", "cgpaTarget"];
  if (!known.some((key) => key in data)) throw new Error("That is not a Synesis backup.");

  const state: State = { ...EMPTY_STATE };
  for (const key of ARRAYS) {
    const value = data[key];
    if (Array.isArray(value)) (state[key] as unknown[]) = value;
  }
  if (typeof data.name === "string") state.name = data.name;
  if (typeof data.cgpaTarget === "number") state.cgpaTarget = data.cgpaTarget;

  const logs = Array.isArray(data.logs) ? (data.logs as LogEntry[]).filter(isLog) : [];
  const sessions = Array.isArray(data.sessions) ? (data.sessions as Session[]).filter(isSession) : [];

  return { state, logs, sessions };
}

const isLog = (e: unknown): e is LogEntry =>
  !!e && typeof e === "object" && typeof (e as LogEntry).id === "string" && typeof (e as LogEntry).day === "string";

const isSession = (e: unknown): e is Session =>
  !!e && typeof e === "object" && typeof (e as Session).id === "string" && typeof (e as Session).studyDay === "string";
