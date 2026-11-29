"use client";

import { App as CapApp } from "@capacitor/app";
import { onAuthStateChanged, type User } from "firebase/auth";
import { collection, onSnapshot } from "firebase/firestore";
import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { auth, db } from "@/lib/firebase";
import { pushWidget, isNative } from "@/lib/native";
import { setSnapshot } from "@/lib/store";
import { registerPush, watchPushToken } from "@/lib/push-client";
import { prunePapers } from "@/lib/paper-files";
import { EMPTY_STATE, type Doc, type LogEntry, type Session, type State } from "@/lib/types";

type AuthValue = { user: User | null; ready: boolean };
const AuthCtx = createContext<AuthValue>({ user: null, ready: false });
export const useAuth = () => useContext(AuthCtx);

type DataValue = { doc: Doc; loading: boolean; hasState: boolean };
const DataCtx = createContext<DataValue>({
  doc: { state: EMPTY_STATE, logs: [], sessions: [] },
  loading: true,
  hasState: false,
});
export const useData = () => useContext(DataCtx);

export default function Providers({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const authReported = useRef(false);
  const [state, setState] = useState<State | null>(null);
  const [hasState, setHasState] = useState(false);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);

  useEffect(() => onAuthStateChanged(auth, (next) => {
    authReported.current = true;
    setUser(next);
    setReady(true);
    if (!next) {
      setState(null);
      setHasState(false);
      setLogs([]);
      setSessions([]);
    }
  }), []);

  // Firebase can stay quiet for a while on a cold offline start. Do not hold the
  // whole app behind its callback: show the login gate instead of a dead spinner.
  // Signing in still works as soon as the network is back.
  useEffect(() => {
    const timer = setTimeout(() => {
      if (!authReported.current) setReady(true);
    }, 2000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!user) return;
    let unwatch: (() => void) | undefined;
    registerPush(user.uid).then(() => watchPushToken(user.uid)).then((stop) => { unwatch = stop; });
    return () => unwatch?.();
  }, [user]);

  useEffect(() => {
    if (!user) return;
    // One listener for the whole database: it is a handful of documents.
    return onSnapshot(
      collection(db, "synesis"),
      (snap) => {
        let next: State = EMPTY_STATE;
        let found = false;
        const nextLogs: LogEntry[] = [];
        const nextSessions: Session[] = [];

        snap.forEach((row) => {
          const data = row.data();
          if (row.id === "state") {
            next = { ...EMPTY_STATE, ...(data as Partial<State>) };
            found = true;
          } else if (row.id.startsWith("logs-") && Array.isArray(data.entries)) {
            nextLogs.push(...(data.entries as LogEntry[]));
          } else if (row.id.startsWith("sessions-") && Array.isArray(data.entries)) {
            nextSessions.push(...(data.entries as Session[]));
          }
        });

        nextLogs.sort((a, b) => a.day.localeCompare(b.day));
        setState(next);
        setHasState(found);
        setLogs(nextLogs);
        setSessions(nextSessions);
        pushWidget(next, nextLogs);
      },
      () => {
        // A denied or failed snapshot must not trap the user on a spinner.
        setState(EMPTY_STATE);
        setHasState(false);
        setLogs([]);
        setSessions([]);
      },
    );
  }, [user]);

  // The app may have been closed for a day; refresh the widget the moment it comes back.
  useEffect(() => {
    if (!isNative()) return;
    prunePapers();
    const handle = CapApp.addListener("appStateChange", ({ isActive }) => {
      if (isActive && state) pushWidget(state, logs);
    });
    return () => {
      handle.then((h) => h.remove()).catch(() => {});
    };
  }, [state, logs]);

  const doc = useMemo(() => ({ state: state ?? EMPTY_STATE, logs, sessions }), [state, logs, sessions]);
  // Publish before consumers render. In an effect they would read last render's
  // snapshot and only show the change after the next navigation.
  setSnapshot(doc);

  return (
    <AuthCtx.Provider value={{ user, ready }}>
      <DataCtx.Provider value={{ doc, loading: !!user && state === null, hasState }}>{children}</DataCtx.Provider>
    </AuthCtx.Provider>
  );
}
