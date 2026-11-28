# Synesis as a standalone Android app

**Date:** 2026-11-28
**Status:** design, awaiting approval

## Intent

Synesis is currently a private Next.js app whose data lives in `.data/db.json` on whatever machine runs the server, and whose UI is rendered on that server. The owner wants the Haven experience instead: install an APK, put a widget on the home screen, get reminders, and have the same data on any device — without running or paying for a server.

Chosen approach: **B — standalone app**. The data layer moves into the browser (Firestore), Next.js is statically exported, and the whole site is bundled inside a Capacitor Android shell. Firestore's local cache makes it work offline; Firebase Auth keeps it private; a native widget module and local notifications supply the rest.

## Goals

- Signed, sideloadable release APK that contains the entire app — no server, no hosting.
- Same UI, same features: Today, Log, Study, Grades, Library, Tasks, Settings, self-study, CGPA.
- Data in Firestore, scoped to one Firebase Auth user, usable from several devices.
- Full function offline: reads from cache, writes queue and sync.
- Android home-screen widget: today's entries, 14-day strip, due count and next item, CGPA line.
- Local reminders: daily close-the-day, weekly review, with a Settings toggle.
- One-time import of the existing `.data/db.json` so nothing is retyped.

## Non-goals

- iOS build, Play Store listing, multi-user accounts, sharing.
- Server-side push/FCM, Vercel cron, web push subscriptions.
- PDF export inside the APK (Android WebView cannot print without a native bridge). Markdown export becomes Copy/Share. The web build keeps Print.
- Background sync while the app is closed; reminders are scheduled locally, not computed from live data.

## Constraints

- Android SDK 35/36 + JDK 21 are installed; no Android Studio. Gradle wrapper downloads itself.
- Capacitor 8.6, Firebase JS SDK 13, Next.js 15 static export (`output: "export"`).
- Static export cannot pre-render `/grades/[id]` or `/study/[code]/[module]` at build time, because the ids live in Firestore. Those routes move to query parameters.
- Firestore document limit is 1 MiB, so logs and sessions are bucketed by month.
- The existing pure modules (`lib/day.ts`, `calc.ts`, `cgpa.ts`, `progress.ts`, `triage.ts`) and their 41 tests stay untouched.

## Architecture

### Data model (Firestore)

```
synesis/state
  name, cgpaTarget
  tasks[], courses[], assessments[], semesters[],
  selfCourses[], projects[], links[], subjects[], sections[]

synesis/logs/{YYYY-MM}      { entries: LogEntry[] }
synesis/sessions/{YYYY-MM}  { entries: Session[] }
```

- `subjects` carries the bundled syllabus plus anything added in-app; seeded from `content/subjects.json` on first sign-in.
- `semesters` seeds to eight empty rows, matching today.
- Writes are whole-field `setDoc(..., { merge: true })` from an in-memory snapshot; single user, last-write-wins. Log adds use `arrayUnion` so two devices cannot drop each other's entry.
- Security rules: read/write only for the owner's uid. No public documents.

### Auth

- Email/password only. The single account is created in the Firebase console; there is no sign-up screen. Google sign-in is out: `signInWithPopup`/redirect is unreliable inside a Capacitor WebView and would need `@capacitor-firebase/authentication` plus a registered SHA-1.
- `/login` is one form, with a "Forgot password" link that sends the Firebase reset email — no extra screens.
- Settings loses the old "Lock" button (it was the passcode's client) and gains "Sign out". Signing back in needs a network, so the phone's own lock is the real protection; the sign-out confirmation says so.

### App data layer

- `lib/firebase.ts`: initialize app, Auth, Firestore with `persistentLocalCache({ tabManager: persistentMultipleTabManager() })`.
- `lib/db.ts`: client-side port of the current `store` methods (same names and semantics where possible). All `app/actions.ts` server actions become plain async functions here.
- `components/providers.tsx`: `AuthProvider` (`onAuthStateChanged`) and `DataProvider` (three snapshot listeners: state, logs, sessions; exposes the assembled `Doc` plus a `loading` flag). Every screen reads from context, so navigation is instant and offline.
- Forms keep `<form action={fn}>` — React 19 supports client-side form actions, so markup barely changes.

### Routes

- Static: `/`, `/log`, `/study`, `/grades`, `/library`, `/tasks`, `/settings`, `/widget`, `/login`.
- Dynamic content via query params, with `trailingSlash: true`:
  - `/grades/course/?id=<courseId>`
  - `/study/subject/?code=<code>`
  - `/study/module/?code=<code>&m=<n>`
- Every link and redirect that pointed at the old segments is updated.
- `/login` replaces `/unlock`; the passcode, `middleware.ts`, `lib/auth.ts` and the `cms` cookie are deleted. A client guard redirects signed-out users to `/login`.
- Theme moves from the `theme` cookie to `localStorage`, applied by a blocking inline script before paint to avoid a flash.

### Removed

`app/api/**`, `middleware.ts`, `lib/auth.ts`, `lib/push.ts`, `components/push-toggle.tsx`, `app/unlock/`, `vercel.json`, `supabase/schema.sql`, the `web-push` dependency, push fields in the data model, and the fs-backed store.

### Android shell

- Capacitor 8: `capacitor.config.ts` with `webDir: "out"`, `appId: "com.karansingh.synesis"`, `appName: "Synesis"`, `androidScheme: "https"`, splash and status-bar colours matching the app.
- `@capacitor/app` for the hardware back button, `@capacitor/local-notifications`, `@capacitor/splash-screen`, `@capacitor/status-bar`, `@capacitor/share`.
- Assets: 1024px icon and splash rendered from `app/icon.svg` through `@capacitor/assets`, navy tile, cardinal mark.

### Widget

Custom Capacitor plugin `SynesisWidget` (Kotlin), modelled on Haven's `modules/haven-widget`:

- `update(json)` writes `synesis-widget.json` into `filesDir` and calls `refresh()`.
- `SynesisWidgetProvider : AppWidgetProvider` renders a `RemoteViews` layout, reads the file, formats every string in Kotlin, taps open the app.
- `updatePeriodMillis = 1800000` (Android's floor) plus immediate refresh on every write.
- 4×2 layout: kicker (day), hero (entries today), 14-day strip as block characters, `3 due · next: Read module 3 notes`, `CGPA 7.96 · need 9.49 in Sem III–VIII`, updated-ago line.
- Payload: `{ counts: { "YYYY-MM-DD": n, ... } for the last 14 days, streak, due, next, cgpa, need, updatedAt }`. Written after each snapshot and on app resume; no-ops on web.
- Kotlin applies the same **01:30** day boundary as `lib/day.ts` and derives today's count and the strip from `counts`, so a widget left alone overnight rolls over correctly without the app being opened.

### Notifications

- `@capacitor/local-notifications`; channel `synesis-reminders`.
- Daily at 21:30 local: "Close the day — what did you learn?" Weekly Sunday 19:00: "Week in review."
- Permission requested when the toggle is turned on; Settings shows the real state. Turning it off cancels all scheduled notifications.
- Bodies are fixed strings, same as Haven's approach, because nothing runs while the app is closed.

### Import

- First sign-in on an empty account shows one prompt: **Import my old data** or **Start fresh**. Import wins over seeding, so the bundled syllabus is only written when the owner starts fresh — otherwise the old subject would land twice under a different id.
- Settings keeps the importer for later use: file picker accepting `.data/db.json`, shape-validated, a confirmation that it **replaces** everything currently stored, then one batch write of `synesis/state` plus the month docs.
- A reinstall does not need import — the data is already in Firestore. The importer is for the first migration and as a manual restore.

## Build and signing

- `npx cap add android`, commit `android/`, gitignore `build/`, `.gradle/`, keystore and `keystore.properties`.
- Generate `synesis-release.jks` with `keytool`; signing config reads `keystore.properties`. Documented in `README.md`: losing the keystore means uninstall/reinstall to update.
- `versionName "1.0.0"`, `versionCode 1`; minSdk 23, target/compile 36.
- `npm run apk` runs export → cap sync → `gradlew assembleRelease`, then copies the APK to `release/Synesis-1.0.0.apk`.

## Verification

1. `npx tsc --noEmit`, `npx vitest run` (41 tests unchanged), `npx next build` producing `out/`.
2. Static smoke: serve `out/` and confirm every route loads and the login guard works.
3. `gradlew assembleRelease` produces a signed APK.
4. Emulator (Medium_Phone_API_36): install, sign in with the disposable test account, run the import (which exercises that path), add a log entry, start/stop a timer, toggle a task, confirm the widget payload file, add the widget to the home screen, schedule and fire a test notification.
5. Firestore rules: unauthenticated REST read denied; owner and test uid reads succeed while developing; the test uid is removed from the rules before the APK is handed over.
6. Screenshot Today and Log in the app at phone width for a visual check.

## What the builder still needs

- Firebase web config, the owner uid, and a disposable test account (uid + password) for emulator verification.
- Confirmation of package id, app name, notification times, and the widget contents above.

## Approaches considered

- **A — hosted Next.js + WebView shell.** Cheapest, keeps the server architecture, but needs hosting, dies offline, and the widget is only as fresh as the last page load. Rejected because the goal is a real installed app.
- **C — PWA / TWA.** No home-screen widgets are possible; fails the core request. Rejected.
- **B — static export + Firestore + Capacitor.** Chosen. Costs a rewrite of the data layer and three route shapes, but yields a self-contained, offline, widget-bearing app.
