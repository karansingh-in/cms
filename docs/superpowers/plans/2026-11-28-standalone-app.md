# Synesis standalone app — implementation plan

> Execute in phase order; each phase ends with a check and a commit. Spec: `docs/superpowers/specs/2026-11-28-synesis-standalone-app-design.md`.

**Goal:** ship a signed Android APK of Synesis that runs on Firestore, works offline, and carries two home-screen widgets plus local reminders.

**Stack:** Next.js 15 static export, React 19 client components, Firebase 13 (Auth + Firestore with persistent cache), Capacitor 8, Kotlin AppWidgetProvider, @capacitor/local-notifications.

## Global constraints

- Do not change the UI design; markup and classes stay as they are.
- Keep `lib/day.ts`, `calc.ts`, `cgpa.ts`, `progress.ts`, `triage.ts` and their tests untouched.
- Day boundary 01:30 everywhere, including Kotlin.
- Owner uid `nHViTRPt8Gf2EZvedB1OAw8T0wB2`; project `synesis-8707a`.
- Package `com.karansingh.synesis`, label Synesis, versionName 1.0.0.
- Reminders: daily 01:00, Sunday 19:00.
- Widget A: upcoming due dates only. Widget B: current active self-study course only.

## File map

| File | Responsibility |
|---|---|
| `lib/types.ts` | entity types, `State`, `Doc`, `EMPTY_STATE`, `logCounts`, `minutesOn` |
| `lib/firebase.ts` | app, auth, Firestore with persistent local cache |
| `lib/db.ts` | `readState`, `saveState`, month docs, session start/stop |
| `lib/actions.ts` | FormData actions used by forms (replaces `app/actions.ts`) |
| `lib/import.ts` | old `db.json` → `State` + month docs, batch write |
| `lib/markdown.ts` | learning-log Markdown from `Doc` |
| `lib/theme.ts` | localStorage theme |
| `lib/native.ts` | widget payload bridge, local notification schedule |
| `components/providers.tsx` | `AuthProvider`, `DataProvider`, `useAuth`, `useData` |
| `components/guard.tsx` | redirect to `/login`, first-run gate |
| `components/first-run.tsx` | import or seed |
| `components/reminder-toggle.tsx` | 01:00 / Sunday 19:00 toggle |
| `components/export-button.tsx` | copy / share Markdown |
| `app/login/page.tsx` | email + password, reset link |
| `app/grades/course/page.tsx` | `?id=` |
| `app/study/subject/page.tsx` | `?code=` |
| `app/study/module/page.tsx` | `?code=&m=` |
| `android/.../widget/*.kt` | two providers, shared payload reader, bridge plugin |
| `firebase/firestore.rules` | owner-only |
| `scripts/build-apk.mjs` | export → sync → assembleRelease → copy |

## Phase 1 — data layer

- Delete server-only modules: `app/actions.ts`, `lib/store.ts`, `lib/auth.ts`, `middleware.ts`, `lib/push.ts`, `app/api/**`, `app/unlock`, `components/push-toggle.tsx`, `public/sw.js`, `vercel.json`, `supabase/`, `vaul`, `web-push`, `@supabase/supabase-js`.
- Add `firebase`, Capacitor packages.
- `next.config.js`: `output: "export"`.
- `lib/types.ts` with the old `Doc` split into `state` + `logs` + `sessions`.
- `lib/firebase.ts` reads `NEXT_PUBLIC_FIREBASE_*`.
- `lib/db.ts`:
  - `readState(): Promise<State>` — `getDoc(synesis/state)`, returns `EMPTY_STATE` if missing.
  - `saveState(patch: Partial<State>): Promise<void>` — `setDoc(merge)`.
  - `addLog(entry)`, `removeLog(id)`, `startSession`, `stopSession` using `synesis/logs|sessions/{YYYY-MM}`.
  - `subscribe(cb)` in providers uses `onSnapshot` directly.
- Verify: `npx tsc --noEmit` after pages are converted (phase 2).

## Phase 2 — screens

- `layout.tsx`: server shell, `<Providers><Guard>{children}</Guard></Providers>`, blocking theme script, no cookie.
- Convert each page to `"use client"` reading `useData()`; replace `notFound()` with a small "Not found" line; links updated to query URLs.
- `app/actions.ts` imports become `@/lib/actions`.
- Settings: name, theme (localStorage), reminders, sign out, import, links; keep the info list.
- `/login` and sign-out.
- Markdown export client-side; Print hidden on native.
- Verify: `npx tsc --noEmit`, `npx next build` → `out/`, serve and smoke-test.

## Phase 3 — shell

- `capacitor.config.ts`, `npx cap add android`.
- Icons/splash from `app/icon.svg` via `@capacitor/assets`.
- Status bar black, splash navy `#101B2B`, back button closes sheets/exit.
- Keystore + signing config, `npm run apk`.
- Verify: install on Medium_Phone_API_36, launch, login screen renders, no console errors.

## Phase 4 — widgets and reminders

- `SynesisWidgetPlugin.kt`: `update(json)` writes `synesis-widget.json` and refreshes both providers.
- `DueWidgetProvider`, `CourseWidgetProvider`, shared `WidgetPayload` formatter with 01:30 boundary.
- Layouts: 4×2 due list (max 4 rows), 4×2 course progress. Black card, hairline, cream text, cardinal bar.
- `lib/native.ts` writes payload after each snapshot; schedules 01:00 daily + Sunday 19:00.
- Verify: debug APK, push payload via `run-as`, add widgets from picker, screenshot; schedule notification and check `dumpsys notification`.

## Phase 5 — ship

- Firestore rules file, README (setup, build, keystore, limits), `.env.example`.
- Full check: tsc, vitest, build, APK size, emulator screenshots.
- Commit and push; hand over APK path + rules to paste.

## Review focus

- Empty Firestore account: must show first-run, not a broken Today.
- Offline cold start: cached data renders, writes queue.
- Widget with no self-study course: shows a quiet empty state, not "NaN".
- Due widget with 0–4 items: rows hide cleanly.
- Login failure / wrong password: readable error, no dead end.
