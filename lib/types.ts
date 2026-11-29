import seed from "@/content/subjects.json";
import type { Section } from "./triage";

export type Session = {
  id: string;
  subject: string | null;
  startedAt: string;
  endedAt: string | null;
  studyDay: string;
};

export type Task = {
  id: string;
  title: string;
  course: string | null;
  dueDay: string | null;
  done: boolean;
};

export type Course = { id: string; name: string; credits: number; target: number | null };

export type Assessment = {
  id: string;
  courseId: string;
  title: string;
  weight: number;
  score: number | null;
  max: number;
  dueDay: string | null;
};

export type LogEntry = { id: string; text: string; category: string; link: string | null; day: string };

/** One university semester. sgpa stays null until the result is out. */
export type Semester = { id: string; number: number; credits: number; sgpa: number | null };

/** A course taken for knowledge, not marks: Stanford CS161, a textbook, a MOOC. */
export type SelfCourse = {
  id: string;
  code: string;
  title: string;
  source: string;
  link: string | null;
  units: number;
  done: number;
};

export type Project = {
  id: string;
  name: string;
  status: "idea" | "building" | "shipped";
  link: string | null;
  note: string | null;
};

export type LinkItem = { id: string; title: string; url: string; tag: string | null };

export type Module = { no: number; title: string; sections: Section[] };
export type Subject = {
  id: string;
  code: string;
  name: string;
  year: string;
  sem: number;
  credits: number;
  examDate: string;
  modules: Module[];
};

/** Everything small enough to live in one document. */
export type State = {
  name: string;
  cgpaTarget: number | null;
  tasks: Task[];
  courses: Course[];
  assessments: Assessment[];
  semesters: Semester[];
  selfCourses: SelfCourse[];
  projects: Project[];
  links: LinkItem[];
  subjects: Subject[];
  sections: { key: string; day: string }[];
};

export type Doc = { state: State; logs: LogEntry[]; sessions: Session[] };

export const EMPTY_STATE: State = {
  name: "",
  cgpaTarget: null,
  tasks: [],
  courses: [],
  assessments: [],
  semesters: [],
  selfCourses: [],
  projects: [],
  links: [],
  subjects: [],
  sections: [],
};

export const id = () => crypto.randomUUID();

/** The bundled syllabus becomes the first row of a database you can extend. */
export function seedState(): State {
  return {
    ...EMPTY_STATE,
    subjects: (seed.subjects as Omit<Subject, "id">[]).map((s) => ({ ...s, id: id() })),
    semesters: Array.from({ length: 8 }, (_, i) => ({
      id: id(),
      number: i + 1,
      credits: 20,
      sgpa: null,
    })),
  };
}

export function minutesOn(sessions: Session[], day: string): number {
  let ms = 0;
  for (const s of sessions) {
    if (s.studyDay !== day) continue;
    const end = s.endedAt ? Date.parse(s.endedAt) : Date.now();
    ms += Math.max(0, end - Date.parse(s.startedAt));
  }
  return Math.round(ms / 60000);
}

export function logCounts(logs: LogEntry[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const entry of logs) counts.set(entry.day, (counts.get(entry.day) ?? 0) + 1);
  return counts;
}
