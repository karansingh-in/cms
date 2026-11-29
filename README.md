# Synesis

A private, single-person study app. Installable on Android as a standalone APK — no server, no hosting bill. Data lives in Firestore and is cached on the device, so it works offline.

## Stack

- Next.js 15, static export into `out/`
- Firebase Auth (email/password) + Firestore with persistent local cache
- Capacitor 8 Android shell
- Two native Android home-screen widgets, written in Java
- Locally scheduled reminders (`@capacitor/local-notifications`)

## Setup

```bash
npm install
cp .env.example .env.local   # fill in the Firebase web config
npm run build                # produces out/
npm run dev                  # browser build during development
```

Firebase console steps: create a project, enable **Authentication → Email/Password** and add your user, create **Firestore** in production mode, and add a Web app to copy the config into `.env.local`. Paste `firebase/firestore.rules` into **Firestore → Rules** and publish. The rules allow only your uid to read or write `synesis/{doc}`.

## Data

One flat collection keeps the snapshot cheap:

```
synesis/state             name, cgpaTarget, tasks, courses, assessments,
                          semesters, selfCourses, projects, links, subjects, sections
synesis/logs-YYYY-MM      { entries: LogEntry[] }
synesis/sessions-YYYY-MM  { entries: Session[] }
```

First sign-in on an empty account offers **Import my old data** (the old `.data/db.json`) or **Start fresh**. Import replaces everything in the account. Reinstalling does not need an import — the data is already in Firestore.

## Android

```bash
npm run apk        # next build → cap sync → gradle assembleRelease → release/Synesis-1.0.0.apk
```

Signing uses `android/keystore.properties` and `android/app/synesis-release.jks`. Both are gitignored. **Back up the keystore**: losing it means you cannot update the installed app without uninstalling first.

`org.gradle.java.home` in `android/gradle.properties` points at JDK 21; Capacitor 8 requires it.

### Widgets

Add **Synesis · Due** or **Synesis · Course** from the home-screen widget picker. The web app writes one small JSON file to the app's private `filesDir` on every snapshot and on resume; Android draws from that file only, with no network code in the widget. Both refresh immediately and Android polls every 30 minutes.

- **Due** — upcoming tasks and unmarked assessments, at most four rows.
- **Course** — the current incomplete self-study course only, with `done/units`.

### Reminders

Settings → Reminders schedules a local notification at 01:00 daily and Sunday 19:00. Nothing runs while the app is closed; the messages are fixed strings.

## What changed from the old server build

Server actions became client functions in `lib/actions.ts`; `middleware.ts`, the passcode, web push, cron routes, Markdown API route, `vercel.json` and the Supabase schema are gone. Course and subject detail pages use query parameters (`?id=`, `?code=`, `?m=`) because a static export cannot pre-render ids that live in Firestore. PDF export becomes clipboard copy inside the APK; the browser build keeps Print.

## Paper feed

`paper-pipeline/` runs daily at 00:30 UTC from GitHub Actions. It fetches the previous UTC day's arXiv papers for the categories in `config.yaml`, scores title and abstract against the interests list, writes new papers to `papers/{arxivId}`, marks the top five with `date` = digest day, and sends one FCM push per registered device. `--dry-run` prints instead of writing.

Add the repository secret **FIREBASE_SERVICE_ACCOUNT** (full service-account JSON). Paste `firebase/firestore.rules` again — it now also covers `papers/{id}` (admin-only writes) and `users/{uid}/paperState|devices` (owner-only).

**For push to work**, register an Android app in the same Firebase project (`com.karansingh.synesis`) and place the downloaded `google-services.json` in `android/app/`. It is gitignored. Without it the app still builds and runs; push registration silently no-ops.

The Papers screen lives at `/papers`, linked from Library. It reads the five picks with today's `date`, writes reading state to `users/{uid}/paperState/{arxivId}`, and caches each PDF to app-private storage. PDFs open in the system viewer; downloads over cellular are off by default in Settings; files older than 14 days are deleted on app start.

`scoring/embedding_score.py` is a stub with `score_papers()` raising `NotImplementedError`; its ordering tests are marked `xfail` until you write the body.

## Checks

```bash
npm run typecheck
npm test
npm run build
```
