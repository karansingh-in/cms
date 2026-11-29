import { arrayUnion, doc, getDoc, setDoc, writeBatch } from "firebase/firestore";
import { addDays, studyDay } from "./day";
import { db } from "./firebase";
import { EMPTY_STATE, id, type LogEntry, type Session, type State } from "./types";

/**
 * One flat collection, so the whole app needs a single snapshot listener:
 *   synesis/state            the small stuff
 *   synesis/logs-2026-11     { entries: LogEntry[] }
 *   synesis/sessions-2026-11 { entries: Session[] }
 * Bucketing by month keeps every document far under Firestore's 1 MiB limit.
 */
export const STATE_DOC = "state";
export const logsDoc = (month: string) => `logs-${month}`;
export const sessionsDoc = (month: string) => `sessions-${month}`;

const stateRef = () => doc(db, "synesis", STATE_DOC);
const monthRef = (kind: "logs" | "sessions", day: string) => doc(db, "synesis", `${kind}-${day.slice(0, 7)}`);

// One writer at a time: two taps in the same frame must not read the same state.
let chain: Promise<unknown> = Promise.resolve();
function serialize<T>(fn: () => Promise<T>): Promise<T> {
  const run = chain.then(fn, fn);
  chain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export async function readState(): Promise<State> {
  const snap = await getDoc(stateRef());
  return snap.exists() ? { ...EMPTY_STATE, ...(snap.data() as Partial<State>) } : EMPTY_STATE;
}

export function saveState(state: State) {
  return setDoc(stateRef(), state, { merge: true });
}

export function mutate(fn: (state: State) => void) {
  return serialize(async () => {
    const state = await readState();
    fn(state);
    await saveState(state);
  });
}

export async function addLog(entry: LogEntry) {
  await setDoc(monthRef("logs", entry.day), { entries: arrayUnion(entry) }, { merge: true });
}

export function removeLog(entryId: string, day: string) {
  return serialize(async () => {
    const ref = monthRef("logs", day);
    const snap = await getDoc(ref);
    const entries = ((snap.data()?.entries ?? []) as LogEntry[]).filter((e) => e.id !== entryId);
    await setDoc(ref, { entries });
  });
}

export function startSession(subject: string | null) {
  return serialize(async () => {
    const day = studyDay();
    const ref = monthRef("sessions", day);
    const snap = await getDoc(ref);
    const entries = (snap.data()?.entries ?? []) as Session[];
    if (entries.some((s) => !s.endedAt)) return;
    const session: Session = { id: id(), subject, startedAt: new Date().toISOString(), endedAt: null, studyDay: day };
    await setDoc(ref, { entries: arrayUnion(session) }, { merge: true });
  });
}

export function stopSession() {
  return serialize(async () => {
    const now = new Date().toISOString();
    const today = studyDay();
    // A session can start before the 01:30 boundary and stop after it, so check the day behind too.
    for (const day of [today, addDays(today, -1)]) {
      const ref = monthRef("sessions", day);
      const snap = await getDoc(ref);
      const entries = (snap.data()?.entries ?? []) as Session[];
      if (!entries.some((s) => !s.endedAt)) continue;
      await setDoc(ref, { entries: entries.map((s) => (s.endedAt ? s : { ...s, endedAt: now })) });
      return;
    }
  });
}

/** Writes a whole dataset at once — used by the first-run import and the restore. */
export async function writeAll(state: State, logs: LogEntry[], sessions: Session[]) {
  const batch = writeBatch(db);
  batch.set(stateRef(), state);
  const group = <T,>(items: T[], key: (item: T) => string) => {
    const map = new Map<string, T[]>();
    for (const item of items) map.set(key(item), [...(map.get(key(item)) ?? []), item]);
    return map;
  };
  for (const [month, entries] of group(logs, (e) => e.day.slice(0, 7))) {
    batch.set(doc(db, "synesis", logsDoc(month)), { entries });
  }
  for (const [month, entries] of group(sessions, (s) => s.studyDay.slice(0, 7))) {
    batch.set(doc(db, "synesis", sessionsDoc(month)), { entries });
  }
  await batch.commit();
}
