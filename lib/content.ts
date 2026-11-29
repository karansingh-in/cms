import { store, type Subject } from "./store";
import { studyDay } from "./day";

export type { Subject };

export function listSubjects(): Subject[] {
  return store.listSubjects();
}

export function getSubject(subjects: Subject[], code: string): Subject | undefined {
  return subjects.find((s) => s.code === code);
}

export function getModule(subjects: Subject[], code: string, no: number) {
  const subject = getSubject(subjects, code);
  const module = subject?.modules.find((m) => m.no === no);
  return subject && module ? { subject, module } : undefined;
}

export function nextExam(now = new Date()): Subject | undefined {
  const today = studyDay(now);
  const subjects = listSubjects();
  return subjects.find((s) => s.examDate >= today) ?? subjects[0];
}
