"use client";

import { signOut } from "firebase/auth";
import { addLog as addLogEntry, mutate, removeLog as removeLogEntry, startSession as startSessionEntry, stopSession as stopSessionEntry } from "./db";
import { auth } from "./firebase";
import { studyDay } from "./day";
import { applyTheme, type Theme } from "./theme";
import { id, type LogEntry, type Project, type Subject } from "./types";

const text = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();
const num = (fd: FormData, key: string): number | null => {
  const raw = text(fd, key);
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
};

export async function startSessionAction(formData: FormData) {
  await startSessionEntry(text(formData, "subject") || null);
}

export async function stopSessionAction() {
  await stopSessionEntry();
}

export async function addTask(formData: FormData) {
  const title = text(formData, "title");
  if (!title) return;
  await mutate((s) => {
    s.tasks.push({ id: id(), title, course: text(formData, "course") || null, dueDay: text(formData, "dueDay") || null, done: false });
  });
}

export async function toggleTask(formData: FormData) {
  const taskId = text(formData, "id");
  const done = text(formData, "done") === "1";
  await mutate((s) => {
    const t = s.tasks.find((x) => x.id === taskId);
    if (t) t.done = done;
  });
}

export async function removeTask(formData: FormData) {
  const taskId = text(formData, "id");
  await mutate((s) => {
    s.tasks = s.tasks.filter((x) => x.id !== taskId);
  });
}

export async function addCourse(formData: FormData) {
  const name = text(formData, "name");
  if (!name) return;
  await mutate((s) => {
    s.courses.push({ id: id(), name, credits: num(formData, "credits") ?? 0, target: num(formData, "target") });
  });
}

export async function setCourseTarget(formData: FormData) {
  const courseId = text(formData, "id");
  const target = num(formData, "target");
  await mutate((s) => {
    const c = s.courses.find((x) => x.id === courseId);
    if (c) c.target = target;
  });
}

export async function removeCourse(formData: FormData) {
  const courseId = text(formData, "id");
  await mutate((s) => {
    s.courses = s.courses.filter((x) => x.id !== courseId);
    s.assessments = s.assessments.filter((a) => a.courseId !== courseId);
  });
}

export async function addAssessment(formData: FormData) {
  const title = text(formData, "title");
  const courseId = text(formData, "courseId");
  if (!title || !courseId) return;
  await mutate((s) => {
    s.assessments.push({
      id: id(),
      courseId,
      title,
      weight: num(formData, "weight") ?? 0,
      score: num(formData, "score"),
      max: num(formData, "max") ?? 100,
      dueDay: text(formData, "dueDay") || null,
    });
  });
}

export async function setScore(formData: FormData) {
  const assessmentId = text(formData, "id");
  const score = num(formData, "score");
  await mutate((s) => {
    const a = s.assessments.find((x) => x.id === assessmentId);
    if (a) a.score = score;
  });
}

export async function removeAssessment(formData: FormData) {
  const assessmentId = text(formData, "id");
  await mutate((s) => {
    s.assessments = s.assessments.filter((x) => x.id !== assessmentId);
  });
}

export async function addLogAction(formData: FormData) {
  const entry = text(formData, "text");
  if (!entry) return;
  const log: LogEntry = {
    id: id(),
    text: entry,
    category: text(formData, "category") || "Study",
    link: text(formData, "link") || null,
    day: text(formData, "day") || studyDay(),
  };
  await addLogEntry(log);
}

export async function removeLogAction(formData: FormData) {
  await removeLogEntry(text(formData, "id"), text(formData, "day") || studyDay());
}

export async function saveSemesters(formData: FormData) {
  await mutate((s) => {
    s.cgpaTarget = num(formData, "target");
    for (let n = 1; n <= 8; n++) {
      const credits = num(formData, `credits_${n}`);
      const sgpa = num(formData, `sgpa_${n}`);
      if (credits === null && sgpa === null) continue;
      let row = s.semesters.find((x) => x.number === n);
      if (!row) {
        row = { id: id(), number: n, credits: 20, sgpa: null };
        s.semesters.push(row);
      }
      row.credits = credits ?? 0;
      row.sgpa = sgpa === null ? null : Math.min(10, Math.max(0, sgpa));
    }
  });
}

export async function addSelfCourse(formData: FormData) {
  const title = text(formData, "title");
  if (!title) return;
  await mutate((s) => {
    s.selfCourses.push({
      id: id(),
      code: text(formData, "code") || title.slice(0, 8).toUpperCase(),
      title,
      source: text(formData, "source") || "Self-study",
      link: text(formData, "link") || null,
      units: Math.max(1, num(formData, "units") ?? 1),
      done: 0,
    });
  });
}

export async function bumpSelfCourse(formData: FormData) {
  const courseId = text(formData, "id");
  const by = num(formData, "by") ?? 0;
  await mutate((s) => {
    const c = s.selfCourses.find((x) => x.id === courseId);
    if (c) c.done = Math.max(0, Math.min(c.units, c.done + by));
  });
}

export async function removeSelfCourse(formData: FormData) {
  const courseId = text(formData, "id");
  await mutate((s) => {
    s.selfCourses = s.selfCourses.filter((x) => x.id !== courseId);
  });
}

export async function addSubject(formData: FormData) {
  const name = text(formData, "name");
  const code = text(formData, "code");
  const examDate = text(formData, "examDate");
  if (!name || !code || !examDate) return;
  const topics = text(formData, "topics")
    .split("\n")
    .map((t) => t.trim())
    .filter(Boolean);
  const subject: Subject = {
    id: id(),
    code: code.toUpperCase(),
    name,
    year: "",
    sem: 0,
    credits: num(formData, "credits") ?? 0,
    examDate,
    modules: topics.length
      ? [
          {
            no: 1,
            title: "Syllabus",
            sections: topics.map((title, i) => ({ id: `s${i + 1}`, title, marks: 5, papers: 5, minutes: 30 })),
          },
        ]
      : [],
  };
  await mutate((s) => {
    s.subjects.push(subject);
  });
}

export async function removeSubject(formData: FormData) {
  const subjectId = text(formData, "id");
  await mutate((s) => {
    s.subjects = s.subjects.filter((x) => x.id !== subjectId);
  });
}

export async function addProject(formData: FormData) {
  const name = text(formData, "name");
  if (!name) return;
  const project: Project = {
    id: id(),
    name,
    status: (text(formData, "status") || "idea") as Project["status"],
    link: text(formData, "link") || null,
    note: text(formData, "note") || null,
  };
  await mutate((s) => {
    s.projects.push(project);
  });
}

export async function setProjectStatus(formData: FormData) {
  const projectId = text(formData, "id");
  const status = text(formData, "status") as Project["status"];
  await mutate((s) => {
    const p = s.projects.find((x) => x.id === projectId);
    if (p) p.status = status;
  });
}

export async function removeProject(formData: FormData) {
  const projectId = text(formData, "id");
  await mutate((s) => {
    s.projects = s.projects.filter((x) => x.id !== projectId);
  });
}

export async function addLink(formData: FormData) {
  const title = text(formData, "title");
  const url = text(formData, "url");
  if (!title || !url) return;
  await mutate((s) => {
    s.links.push({ id: id(), title, url, tag: text(formData, "tag") || null });
  });
}

export async function removeLink(formData: FormData) {
  const linkId = text(formData, "id");
  await mutate((s) => {
    s.links = s.links.filter((x) => x.id !== linkId);
  });
}

export async function toggleSection(formData: FormData) {
  const key = text(formData, "key");
  if (!key) return;
  const done = text(formData, "done") === "1";
  await mutate((s) => {
    s.sections = s.sections.filter((x) => x.key !== key);
    if (done) s.sections.push({ key, day: studyDay() });
  });
}

export async function setName(formData: FormData) {
  const name = text(formData, "name");
  await mutate((s) => {
    s.name = name;
  });
}

export async function setTheme(theme: Theme) {
  applyTheme(theme);
}

export async function signOutAction() {
  await signOut(auth);
}

// Names used by the screens; kept as aliases so the form markup did not change.
export const addLog = addLogAction;
export const removeLog = removeLogAction;
export const startSession = startSessionAction;
export const stopSession = stopSessionAction;
