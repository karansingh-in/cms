import { Capacitor, registerPlugin } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import type { LogEntry, Session, State } from "./types";
import { studyDay } from "./day";

type WidgetBridge = { update(options: { json: string }): Promise<void> };

/** Kotlin side: writes the payload to filesDir and refreshes both providers. */
const Widget = registerPlugin<WidgetBridge>("SynesisWidget");

export const isNative = () => Capacitor.isNativePlatform();

/**
 * The widget cannot query Firestore: it is a RemoteViews layout with no network.
 * So the app hands it the two things it draws, as one small JSON file.
 */
export function pushWidget(state: State, logs: LogEntry[]) {
  if (!isNative()) return;
  const today = studyDay();
  const due = [
    ...state.tasks.filter((t) => !t.done && t.dueDay && t.dueDay >= today).map((t) => ({ title: t.title, day: t.dueDay! })),
    ...state.assessments
      .filter((a) => a.score === null && a.dueDay && a.dueDay >= today)
      .map((a) => ({ title: a.title, day: a.dueDay! })),
  ]
    .sort((a, b) => a.day.localeCompare(b.day))
    .slice(0, 4);

  const course =
    state.selfCourses.find((c) => c.done < c.units) ?? state.selfCourses[0] ?? null;

  const payload = {
    due,
    course: course && { code: course.code, title: course.title, done: course.done, units: course.units },
    updatedAt: Date.now(),
  };

  Widget.update({ json: JSON.stringify(payload) }).catch(() => {
    /* a missing widget is not an error */
  });
}

const CHANNEL = "synesis-reminders";
const DAILY = 1;
const WEEKLY = 2;

export async function remindersOn(): Promise<boolean> {
  if (!isNative()) return false;
  const { notifications } = await LocalNotifications.getPending();
  return notifications.some((n) => n.id === DAILY);
}

export async function setReminders(on: boolean): Promise<boolean> {
  if (!isNative()) return false;
  const { display } = await LocalNotifications.checkPermissions();
  if (on && display !== "granted") {
    const asked = await LocalNotifications.requestPermissions();
    if (asked.display !== "granted") return false;
  }

  await LocalNotifications.cancel({ notifications: [{ id: DAILY }, { id: WEEKLY }] });
  if (!on) return false;

  await LocalNotifications.createChannel({
    id: CHANNEL,
    name: "Reminders",
    description: "Close the day, review the week",
    importance: 4,
    visibility: 1,
  });

  await LocalNotifications.schedule({
    notifications: [
      {
        id: DAILY,
        title: "Close the day",
        body: "What did you learn today? One line is enough.",
        channelId: CHANNEL,
        schedule: { on: { hour: 1, minute: 0 }, repeats: true, allowWhileIdle: true },
      },
      {
        id: WEEKLY,
        title: "Week in review",
        body: "Six days of entries. What actually stuck?",
        channelId: CHANNEL,
        schedule: { on: { weekday: 1, hour: 19, minute: 0 }, repeats: true, allowWhileIdle: true },
      },
    ],
  });

  return true;
}
