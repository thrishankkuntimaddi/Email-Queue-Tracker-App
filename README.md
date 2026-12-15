# 📧 Email Cooldown Dashboard

> **Real-time email rate-limit tracker — across every device, instantly.**

A Progressive Web App (PWA) built for power users who manage multiple email accounts with platform-imposed send cooldowns. It lets you track which emails are currently live (ready to use), how long before a cooling-down address unlocks, and which address you're actively using — all synced in real time across every device you own.

---

## 📌 Description

Managing dozens of email accounts with staggered cooldown timers is painful. Spreadsheets fall out of sync, sticky notes get lost, and keeping track manually across a phone and a desktop is error-prone.

**Email Cooldown Dashboard** solves this by giving you:

- A single, always-current source of truth for your entire email queue
- Live countdown timers that update every second
- Real-time cross-device sync via Firestore — open it on your phone and your laptop simultaneously and both update instantly
- A "Currently Using" workflow to log which email you're actively sending from and register its new cooldown timestamp when you're done

It is designed to be **fast, minimal, and distraction-free** — installed as a PWA so it feels like a native app on both desktop and mobile.

---

## 🚀 Live Demo

**Deployed on GitHub Pages:**

🔗 [https://thrishankkuntimaddi.github.io/Email-Queue-Tracker-App](https://thrishankkuntimaddi.github.io/Email-Queue-Tracker-App)

> ⚠️ The live app requires a personal Firebase project. Create your own account via the Sign Up page to access all features.

## 📥 Download the App

Installable apps for **macOS, Windows, Linux and Android** are on the [**Releases page**](https://github.com/thrishankkuntimaddi/Email-Queue-Tracker-App/releases/latest). They use the same account and sync with the web version.

| Platform | Download |
|---|---|
| macOS (Apple Silicon and Intel) | `.dmg` |
| Windows | `-setup.exe` or `.msi` |
| Linux | `.AppImage`, `.deb` or `.rpm` |
| Android | `.apk` |

The builds aren't code-signed by Apple or Microsoft yet, so each OS warns once on first launch. The [release notes](https://github.com/thrishankkuntimaddi/Email-Queue-Tracker-App/releases/latest) explain how to get past the warning on each platform. You can also install the web app straight from the browser (Install / Add to Home Screen).

---

## 🧩 Features

### Core Queue Management
- **Live / Cooldown Detection** — emails are automatically classified as `LIVE` (ready) or on cooldown based on their unlock time
- **Real-time Countdown Timers** — every email on cooldown shows a live countdown (`2h 5m 7s`, or `5d 7h 32m` for long cooldowns), ticking every second
- **Usage tracking** — each email records how many times it has been used and when it was last used
- **Priority Groups** — import emails in named groups (High Priority, Secondary, System, Testing, Backup) separated by `——————` dividers
- **Smart Sorting** — live emails always surface at the top, cooldown emails are sorted by soonest-unlocking first

### "Currently Using" Workflow
- Tap **Use** on any live email to flag it as "currently in use" — synced instantly to all devices
- Enter the platform's cooldown when done — `2h 30m`, `10:35 PM` or `3/17/2026, 10:35 PM` all work, with a live preview before you confirm (`Enter`)
- A **Suggested** pick (highest-priority group, longest-rested email) on the Ready panel
- A toast when an email comes off cooldown, plus a **live forecast** and **recent activity** log on the Dashboard

### Inline Editing
- Edit any email's cooldown directly in the queue row, using the same formats as above (leave it empty to mark the email LIVE)
- A preview shows the parsed unlock time before you save; unreadable input is rejected instead of silently saved
- Emails imported with an unreadable time are flagged **FIX TIME** until you correct them
- Keyboard shortcuts: `Enter` to save, `Escape` to cancel

### Import & Export
- **Paste Import** — bulk-paste a formatted list (`01 - email@domain.com - 3/12/2026, 1:28 PM`); times can also be `LIVE`, a duration like `2h`, or left out
- **Add or Replace** — append to the current queue (addresses already in it are skipped) or replace the whole queue
- **JSON Backup Upload** — restore from a backup file, in either the current or the old (v1) format
- **Export to Clipboard** — copy the entire queue as a plaintext list that re-imports cleanly, priority groups included
- **Download JSON Backup** — save a dated `.json` snapshot (`email-cooldown-backup-YYYY-MM-DD.json`) including usage stats
- **Search** — instant search/filter across all emails in the queue

### Notifications
- In-app toasts when an email comes off cooldown while the app is open
- **Undo** after deleting an email
- Every failed save is reported, so a change is never silently lost

### Real-time Cross-Device Sync
- Firestore `onSnapshot` listener pushes updates from any device to all others instantly
- **Per-email documents** — two devices editing different emails never overwrite each other
- **Optimistic UI** — changes appear immediately; the Firestore write happens in the background
- **Offline-first** — IndexedDB persistence keeps the app functional with no network; data syncs when connectivity returns
- **Sync status** — the header shows **Saving…** while changes are uploading and **Offline** when showing cached data
- **Sync Now** — flushes pending changes and forces a round-trip to the server

### Authentication & Security
- Email / password sign-up and sign-in via Firebase Auth
- **Email verification gate** — unverified accounts see a verification wall and cannot access the app
- Data is scoped per user (`users/{uid}/…`) — no cross-user data leakage
- Sign out detaches all Firestore listeners

### Account Management
- **Delete Account** — asks for your password, then permanently deletes all of this app's data (emails, activity log, state) and your Firebase Auth account. Re-authenticating first means the account can't be left half-deleted.
- Two-step confirmation for destructive actions (Clear All, Delete Account)

> ⚠️ **Shared Firebase project:** the live deployment uses a Firebase project shared with other apps, so they share one login. Deleting your account here removes that login for all of them (their data is not touched).

### PWA
- Installable on desktop and mobile (Android / iOS)
- Auto-updating service worker via Workbox
- Firebase endpoints are always fetched `NetworkOnly` — no stale auth tokens or Firestore data from the service worker cache
- Apple-specific meta tags for seamless home-screen install on iOS

### Responsive Layouts
- **Desktop (≥ md)** — all four modules rendered vertically on a single scrollable page
- **Mobile (< md)** — bottom navigation bar with four tabs: Dashboard, Queue, Ready, Settings

---

## 🏗️ Tech Stack

| Layer | Technology |
|---|---|
| **Framework** | [React 19](https://react.dev/) |
| **Build Tool** | [Vite 7](https://vitejs.dev/) |
| **Styling** | [Tailwind CSS v4](https://tailwindcss.com/) (via `@tailwindcss/vite`) |
| **Backend / Auth** | [Firebase v13](https://firebase.google.com/) — Auth + Firestore |
| **Offline Cache** | Firestore IndexedDB Persistence + Workbox (via `vite-plugin-pwa`) |
| **PWA** | `vite-plugin-pwa` with Workbox |
| **Icons** | [Lucide React](https://lucide.dev/) |
| **Testing** | [Vitest 5](https://vitest.dev/) — unit tests for time parsing, sorting and import/export |
| **UI Primitives** | `@radix-ui/react-slot`, `class-variance-authority`, `clsx`, `tailwind-merge` |
| **Deployment** | GitHub Pages (via `gh-pages` + GitHub Actions) |
| **Desktop app** | [Tauri 2](https://tauri.app/) — native window around the system web view (`src-tauri/`) |
| **Android app** | [Capacitor 9](https://capacitorjs.com/) (`android/`) |
| **CI/CD** | GitHub Actions on Node 24 — on every push to `main`: install, run tests, build with Firebase secrets, deploy `dist/` |

---

## 📂 Project Structure

```
Email-Queue-Tracker-App/
├── .github/
│   ├── release-notes.md        # Body of each GitHub Release
│   └── workflows/
│       ├── deploy.yml          # CI/CD: test, build & deploy to GitHub Pages
│       └── release.yml         # On a v* tag: build installers, publish a GitHub Release
├── public/
│   ├── email-icon.svg          # App favicon (SVG)
│   ├── pwa-192.png             # PWA icon (192×192)
│   ├── pwa-512.png             # PWA icon (512×512, also maskable)
│   └── apple-touch-icon.png   # iOS home-screen icon
├── src/
│   ├── main.jsx                # React entry point
│   ├── App.jsx                 # Auth gate, routing shell, layout (Header, BottomNav)
│   ├── index.css               # Global Tailwind imports + custom CSS
│   ├── assets/                 # Static assets (images, fonts)
│   ├── context/
│   │   └── toast.jsx           # Toast notifications (errors, undo, unlock alerts)
│   ├── hooks/
│   │   └── useAppData.js       # Core data hook — Firestore listeners + all action functions
│   ├── lib/
│   │   ├── firebase.js         # Firebase app init (Auth + Firestore with persistence)
│   │   ├── auth.js             # Pure Firebase Auth functions (signIn, signUp, signOut, delete)
│   │   ├── db.js               # Firestore data layer (listeners, per-email writes, v1→v2 migration)
│   │   ├── time.js             # Browser-independent time parsing + formatting
│   │   ├── time.test.js        # Unit tests for time.js
│   │   ├── helpers.js          # Priority groups, sorting, next-email pick, import/export
│   │   ├── helpers.test.js     # Unit tests for helpers.js
│   │   └── utils.js            # Tailwind class merge utility (cn)
│   ├── modules/
│   │   ├── login.jsx           # LoginScreen + VerificationWall components
│   │   ├── dashboard.jsx       # Stats, "Currently Using" bar, live forecast, recent activity
│   │   ├── queue.jsx           # Full email queue table (desktop) + cards (mobile)
│   │   ├── ready.jsx           # Suggested pick, "Ready to Use" + "Next Unlocking" panels
│   │   └── settings.jsx        # Import, Export, Backup, Sync, Sign Out, Delete Account
│   └── components/
│       ├── CurrentlyUsingBar.jsx  # "Currently Using" bar (Dashboard + Queue)
│       ├── ImportPanel.jsx        # Paste / JSON import, append or replace
│       └── ui/                    # Shared UI primitives (button, badge, …; cva variants in variants.js)
├── src-tauri/                  # Desktop app (Tauri): Rust entry point, config, icons
├── android/                    # Android app (Capacitor) project
├── capacitor.config.json       # Capacitor app id, web dir, system-bar style
├── index.html                  # HTML shell with PWA meta tags
├── vite.config.js              # Vite + Tailwind + PWA plugin configuration (also used by Vitest)
├── eslint.config.js            # ESLint flat config
├── .env.example                # Environment variable template
└── package.json
```

---

## ⚙️ Installation & Setup

### Prerequisites

- **Node.js** 24+ and **npm** ≥ 10
- *Desktop app only:* [Rust](https://rustup.rs/) and the [Tauri prerequisites](https://tauri.app/start/prerequisites/) for your OS
- *Android app only:* JDK 21 and the Android SDK (platform 37)
- A [Firebase](https://console.firebase.google.com/) project with **Authentication** (Email/Password) and **Firestore** enabled, plus the [security rules](#-firestore-security-rules) below

---

### 1. Clone the Repository

```bash
git clone https://github.com/thrishankkuntimaddi/Email-Queue-Tracker-App.git
cd Email-Queue-Tracker-App
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Copy the example file and fill in your Firebase project credentials:

```bash
cp .env.example .env
```

Open `.env` and add your values (see [Environment Variables](#-environment-variables) below).

### 4. Run Locally

```bash
npm run dev
```

The app will be available at `http://localhost:5173`.

> **Note:** The service worker is disabled in development mode (`devOptions.enabled: false`) to avoid caching side-effects during development.

### 5. Run Tests and Lint

```bash
npm test        # Vitest, single run
npm run lint    # ESLint
```

### 6. Build for Production

```bash
npm run build
```

The production bundle is output to `dist/`.

### 7. Preview Production Build

```bash
npm run preview
```

### 8. Desktop and Android Apps (optional)

Both apps bundle a **native build** of the frontend (`npm run build:native` → `dist-native/`, served from the app's root, no service worker). Vite reads Firebase config from `.env` or `.env.native.local`.

```bash
npm run tauri dev                 # desktop app with hot reload
npm run tauri build               # desktop installer for this OS → src-tauri/target/release/bundle/

npm run android:sync              # build + copy into android/
cd android && ./gradlew assembleRelease   # APK → android/app/build/outputs/apk/release/
```

A signed Android build needs `ANDROID_KEYSTORE_PATH`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD` in the environment. Without them, Gradle produces an unsigned APK.

---

## 🔑 Environment Variables

Create a `.env` file at the project root with the following variables. All values come from your Firebase project's **Project Settings → Your Apps → SDK setup and configuration**.

| Variable | Description |
|---|---|
| `VITE_FIREBASE_API_KEY` | Firebase Web API key |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase Auth domain (e.g. `your-project.firebaseapp.com`) |
| `VITE_FIREBASE_PROJECT_ID` | Firestore project ID |
| `VITE_FIREBASE_STORAGE_BUCKET` | Firebase Storage bucket (e.g. `your-project.appspot.com`) |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Cloud Messaging sender ID |
| `VITE_FIREBASE_APP_ID` | Firebase App ID |
| `VITE_FIREBASE_MEASUREMENT_ID` | Firebase Analytics measurement ID *(optional)* |

> ⚠️ **Never commit `.env` to version control.** The `.gitignore` already excludes it. For GitHub Actions deployments, add these values as **GitHub Repository Secrets** — the CI workflow injects them at build time.

---

## 🔒 Firestore Security Rules

Every document lives under `users/{uid}/…`, so these owner-only rules are all the app needs in a project of its own:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```

If your Firebase project is shared with other apps, don't deploy this file over the existing rules: merge it into them so you don't overwrite the other apps' rules.

---

## 🧠 How It Works

### Data Model (schema v2)

Each email is its own Firestore document, so two devices editing different rows never overwrite each other:

```
users/{uid}/emails/{emailId}    one document per email
users/{uid}/cooldown/data       { currentUsing, currentUsingAt, schemaVersion: 2 }
users/{uid}/events/{eventId}    activity log — one entry each time you press Done
```

```json
{
  "email": "user@example.com",
  "cooldownUntil": 1773734157000,
  "order": 0,
  "group": 1,
  "useCount": 3,
  "lastUsedAt": 1773700000000,
  "createdAt": 1773600000000,
  "updatedAt": 1773700000000
}
```

`cooldownUntil` is epoch milliseconds; `null` means LIVE. Times are parsed by `src/lib/time.js`, never by `new Date(string)` (Safari can't parse `"3/12/2026, 1:28 PM"`). Rows whose imported time couldn't be read keep it in `invalidRaw` and show **FIX TIME** in the queue.

Pressing **Done** updates the email's cooldown and usage stats, clears `currentUsing` and appends an activity event in one atomic batch.

**Upgrading from v1:** accounts that still have the old single-document `emails` array are migrated automatically on first load, in a transaction that keeps each email's id (so two devices migrating at once can't duplicate rows). Migration only runs against confirmed server data, never a cached copy. Old v1 JSON backups can still be imported.

### Time Input

`parseTimeInput` in `src/lib/time.js` accepts:

| Input | Meaning |
|---|---|
| empty, `LIVE` | Available now |
| `2h`, `2h 30m`, `+90m`, `in 1d` | Duration from now |
| `10:35 PM`, `22:35` | Next occurrence of that clock time (today, or tomorrow if already past) |
| `3/17/2026, 10:35:57 PM`, `3/17/2026 22:35` | Absolute local time (US format) |
| `2026-03-17T22:35`, ISO with `Z`/offset | Absolute time |

Impossible dates (e.g. `2/31/2026`) and anything else are rejected with an error message.

### Choosing the Next Email

The **Suggested** pick on the Ready panel is the live email in the highest-priority group that has rested the longest (least recently used), with import order as the tie-breaker. The Dashboard's **live forecast** shows how many emails will be available in 1h, 3h, 6h, 12h and 24h.

### Real-time Sync Architecture

```
Device A writes → Firestore applies it to A's listeners immediately (latency compensation)
                ↓
         Firestore server
                ↓
Device B's onSnapshot fires → UI updates instantly
```

The listeners *are* the optimistic state — there's no separate in-memory cache. Writes never block the UI (offline they stay queued in IndexedDB); if the server rejects one, Firestore rolls it back and a toast reports it. The header shows **Saving…** while writes are pending and **Offline** when data is served from cache.

### Countdown Timer

A global `setInterval` in `App.jsx` fires every 1 000 ms and updates `now`. Every module receives the same `now`, so all countdowns stay in sync. Only the active layout (desktop or mobile, chosen with a media query) is rendered.

### Priority Groups

During a bulk import, emails are separated into groups using `——————` divider lines. Each group gets an incrementing `group` number that maps to a visual priority badge:

| Group | Label | Color |
|---|---|---|
| 1–2 | High Priority | Red |
| 3–4 | Secondary | Amber |
| 5–6 | System | Violet |
| 7 | Testing | Blue |
| 8+ | Backup | Zinc |

### Smart Sort Order

The queue is sorted as follows:
1. **LIVE emails first** — by priority group, then original import order
2. **Emails needing a time fix** next
3. **Cooling-down emails last** — soonest-unlocking first

---

## 🚧 Challenges & Solutions

| Challenge | Solution |
|---|---|
| **Random sign-outs on mobile / PWA reinstall** | Used `initializeAuth` with an explicit `[indexedDBLocalPersistence, browserLocalPersistence]` chain instead of `getAuth`, so persistence is locked in before any observer fires |
| **Two devices overwriting each other's edits** | Schema v2 stores one document per email, so each action only writes the rows it changes |
| **Safari failing to parse cooldown times** | All parsing goes through `time.js` (explicit formats, unit-tested) instead of `new Date(string)` |
| **`SharedWorker` failure in mobile standalone PWA mode** | Firestore's `persistentMultipleTabManager` (requires `SharedWorker`) is wrapped in a `try/catch` that falls back to `persistentSingleTabManager` |
| **Service worker caching Firebase auth tokens** | Workbox `runtimeCaching` rules set all `googleapis.com` and `firebase.googleapis.com` endpoints to `NetworkOnly` |
| **Deprecated/vulnerable packages in the PWA toolchain** | `workbox-build` still pins old `glob` and `source-map`; scoped npm `overrides` in `package.json` pin patched versions (see [Maintenance](#-maintenance)) |
| **Cross-device "Currently Using" state** | `currentUsing` lives in `users/{uid}/cooldown/data`; pressing Done updates the email, clears `currentUsing` and logs an event in one atomic batch |
| **Optimistic updates without Firestore delay** | Firestore latency compensation applies local writes to listeners instantly; failed writes are rolled back and reported in a toast |

---

## 🔮 Future Improvements

- [ ] **Push Notifications** — notify the user when an email unlocks even while the app is closed (in-app toasts already cover the open-app case)
- [ ] **Platform Presets** — auto-detect cooldown duration for popular platforms (e.g., Gmail: 24h, Outlook: 12h)
- [ ] **Analytics Dashboard** — charts of usage frequency and cooldown lengths, built on the existing activity log
- [ ] **Team / Shared Queues** — Firestore security rules + invite system to share a queue across multiple users
- [ ] **Drag-and-drop Reordering** — manually reorder email priority within a group
- [ ] **Dark / Light Theme Toggle** — the app is currently dark-only
- [ ] **CSV Import** — accept `.csv` files in addition to the current plaintext paste and JSON backup formats

---

## 📸 UI Overview

| Screen | Description |
|---|---|
| **Login / Sign-up** | Clean dark-themed auth form with email/password fields and a verification wall for unverified accounts |
| **Dashboard** | Stat cards (LIVE, On Cooldown, Next Unlocking), the "Currently Using" bar, a live forecast and recent activity |
| **Ready** | A Suggested next email, the top 5 live emails with a "Use" button, and the top 5 soonest-unlocking emails with live countdowns |
| **Queue** | Full sortable, searchable list (table on desktop, cards on mobile) with Import, inline cooldown edit, delete with undo, and FIX TIME flags |
| **Settings** | Import (add or replace), Export to clipboard, Download JSON Backup, sync status + Sync Now, Sign Out, and Danger Zone (Clear All, password-confirmed Delete Account) |

---

## 🤝 Contributing

Contributions are welcome! Here's how to get started:

1. **Fork** the repository
2. **Create a feature branch**: `git checkout -b feature/your-feature-name`
3. **Make your changes** and ensure tests pass and the app builds cleanly: `npm test && npm run build` (CI runs the tests too and won't deploy if they fail)
4. **Lint your code**: `npm run lint`
5. **Commit** with a clear message: `git commit -m "feat: add push notifications for unlocked emails"`
6. **Open a Pull Request** describing your changes

### Guidelines

- Keep one Firestore document per email; an action should only write the documents it changes
- All Firestore reads/writes go through `src/lib/db.js`, the only file that imports `firebase/firestore`
- Parse and format times only with `src/lib/time.js` — never `new Date(someString)` — and add tests for new formats
- Keep `time.js` and `helpers.js` pure (pass `now` in) so they stay testable
- Maintain the `VITE_*` environment variable naming convention for any new Firebase feature flags
- Test on both desktop and mobile viewport sizes before submitting

---

## 🚀 Releases

Installers are built by `.github/workflows/release.yml`. To publish a new version:

1. Bump `"version"` in `package.json` (the desktop and Android apps read it from there).
2. Commit, then tag and push: `git tag v1.2.0 && git push origin v1.2.0`

The workflow runs the tests, creates a draft release, builds the macOS, Windows, Linux and Android installers in parallel, attaches them, and then publishes the release. It refuses to run if the tag doesn't match `package.json`. **Actions → Release installable apps → Run workflow** builds the same files as workflow artifacts without making a release.

**Repository secrets used:** the `VITE_FIREBASE_*` values, plus `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD` for signing the APK.

> ⚠️ **Keep the Android keystore safe.** Android only installs an update over an existing install if both are signed with the same key. If the keystore is lost, users must uninstall and reinstall to get new versions. Keep an offline backup of the keystore file and its passwords.

---

## 🛠️ Maintenance

- **Dependency overrides:** `package.json` has `overrides` for `workbox-build` (pulled in by `vite-plugin-pwa`) that pin `glob` ^15 and `source-map` ^0.8.0, because workbox still asks for deprecated, vulnerable versions. When a new `workbox-build` release updates those itself, delete the overrides.
- **Audit:** `npm audit` should report 0 vulnerabilities; CI prints the result on every install.
- **Bundle size:** Firebase 13's Firestore bundles `re2js`, which makes the app about 232 KiB gzipped. The service worker caches it, so users download it once per release.

---

## 📜 License

This project is licensed under the **MIT License**.

```
MIT License

Copyright (c) 2026 Thrish Ank Kuntimaddi

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

<div align="center">
  Built with ⚡ React + Firebase + Vite · Deployed on GitHub Pages
</div>
