# LUMI ADMIN PANEL V2 — LEMONISH STYLE & UPGRADE PROMPT

> **How to use this file:** Paste this entire file (or `01_PASTE_THIS_PROMPT.md` + all files in `admin panel v2 update/`) into your Admin Website AI builder alongside your existing Admin Panel codebase.

---

## PART 1: READY-TO-PASTE PROMPT

Update my existing **Lumi Admin Panel** to **V2 (synced with Lumi Android `v0.3.2`, versionCode `32`)** using the attached `firebase-config.json`, `SCHEMA.md`, `firestore.rules`, `beta_control.default.json`, and `lumi-admin-sdk.mjs`.

### Critical Backend & Compatibility Rules
1. **Keep the exact named Firestore database:** Always initialize Firestore with `getFirestore(app, "ai-studio-android-lumi-6c0bf2ea-20fa-41fb-b7da-e89eeb10fc37")` (NEVER `(default)`).
2. **Preserve all existing working admin features:** Keep Google Sign-In (`inammdletye1@gmail.com`), the Remote Update / End-of-Beta Lock (`app_config/beta_control`), Beta Analytics (`beta_daily_pings`), and Feedback Inbox (`beta_feedback`) working without breaking existing routes or auth.
3. **Update SDK & Schema to V2:** Replace the old `lumi-admin-sdk.mjs` and schema mappings with the attached `v2` versions so the dashboard tracks real `v0.3.2` live engagement metrics cleanly.
4. **No hardcoded fake metrics:** Every chart, counter, genre pill, and status badge must bind to live Firestore data via `lumi-admin-sdk.mjs` (`subscribeDailyPings`, `subscribeBetaFeedback`, `subscribeBetaControl`, `computeBetaAnalytics`). Show clean empty states when `pings.length === 0`.

---

## PART 2: THE "LEMONISH" DESIGN SYSTEM (MATCH LUMI ANDROID V0.3.2)

Your admin panel should look and feel like the companion web cockpit to the Lumi Android app — tactile, high-contrast, playful-yet-sharp **"Lemonish" dark mode** (with an optional Light Lemonish toggle).

### 1. Color Tokens (Exact Match to Lumi `Color.kt`)

#### Dark Mode (Default)
| Token | Hex | Usage |
| --- | --- | --- |
| `--bg` | `#0A0E09` | Page canvas |
| `--bg-glow` | `#1F2B0E` | Subtle radial glow behind top header (`radial-gradient(circle at 20% 0%, #1F2B0E 0%, transparent 55%)`) |
| `--surface-quiet` | `#11160F` | Secondary panels, table rows, inset wells |
| `--card` | `#151B13` | Primary card fill |
| `--card-elevated` | `#1B2318` | Hovered / modal cards |
| `--border` | `#242E21` | 2px crisp card border |
| `--card-lip` | `#0D110B` | 4px–5px solid bottom lip (`box-shadow: 0 5px 0 #0D110B`) |
| `--lemon` (`--lime`) | `#C2F73E` | Primary Lemon-Lime CTA buttons, active tabs, progress fills, live dot |
| `--lemon-lip` | `#729C0E` | Solid bottom lip on primary Lemon buttons (`box-shadow: 0 5px 0 #729C0E`) |
| `--lemon-ink` | `#101B08` | High-contrast dark ink text/icons on Lemon surfaces |
| `--selected-fill` | `#1E2B12` | Highlighted card/chip fill |
| `--card-hero` | `#182211` | Hero summary & remote lock preview card fill |
| `--card-hero-border` | `#2E4315` | Hero border |
| `--text` | `#F2F5ED` | Primary text |
| `--muted` | `#9AA791` | Secondary labels & metadata |
| `--dim` | `#74816C` | Timestamps & subtle captions |
| `--streak-orange` | `#F59E2D` | Returning users / active streaks / warnings |
| `--gem-blue` | `#4CC9F0` | Play time / audio playback metrics |
| `--error-red` | `#EF4444` | Hard-lock state, stream errors, delete feedback |

#### Optional Light Mode Toggle
| Token | Hex |
| --- | --- |
| `--bg` | `#F3F6EF` |
| `--bg-glow` | `#DFF2B4` |
| `--card` | `#FFFFFF` |
| `--border` | `#CFE0C0` |
| `--card-lip` | `#D1DCC7` |
| `--lemon` | `#9EE61A` |
| `--lemon-lip` | `#669B05` |
| `--accent-text` | `#477300` |
| `--text` | `#11160D` |
| `--muted` | `#53604B` |

### 2. Typography & Shape
- **Font:** Load Google Font **`Nunito`** (`700`, `800`, `900`) for headings, KPI numbers, badges, and UPPERCASE chunky buttons (`letter-spacing: 0.06em`), with clean sans fallback (`Inter` / `system-ui`) for dense table data.
- **Radii:** Cards `20px`, Buttons `16px`, Chips/Pills `999px` or `14px`, Inputs `14px`.
- **Signature Tactile Rule ("Lemonish Chunky Feel"):**
  - Every primary button and key card uses `border: 2px solid var(--border)` + solid bottom lip (`border-bottom-width: 5px` or `box-shadow: 0 5px 0 ...`).
  - Hover/active physics on buttons: `transform: translateY(3px)` with reduced lip (`box-shadow: 0 2px 0 var(--lemon-lip)`), giving a physical press feel without heavy blur or lag.

---

## PART 3: REQUIRED V2 DASHBOARD SECTIONS & DATA BINDINGS

Upgrade the UI into **4 focused views / tabs** (sticky top bar with Live Sync indicator, Theme toggle, and Admin account badge):

### 1. Live Overview & Retention KPIs (Top Hero Strip + Charts)
Bind directly to `computeBetaAnalytics(pings, feedback)` from `lumi-admin-sdk.mjs`:
- **Active Right Now (Live 5m Heartbeat):** `activeRightNowEstimate` with a pulsing `#C2F73E` dot (`heartbeatCount` live pings triggered every ~90s by Lumi v0.3.2).
- **Daily Active Users (DAU Today):** `activeTodayCount` + daily bar/area chart from `dailyActiveUsers`.
- **Total Unique Installs:** `totalUniqueInstalls`.
- **Returning Users & Retention Rate:** `returningUsersCount` and `returnRatePercent` (`%` of installs with `isReturningUser == true` or `returnDaysCount > 1`).
- **Avg App Stay vs. Avg Listening Time:** Format `avgForegroundSecondsPerPing` (`timeSpentSeconds`) alongside `avgPlaySecondsPerPing` (`activePlaySeconds`) using `formatDurationHuman(...)`, plus total cumulative listening hours across all installs (`totalPlayTimeSeconds`).
- **Feature Adoption & Health Row:**
  - Floating Bubble Adoption (`orbAdoptionCount`)
  - Offline Vault Users (`offlineDownloadAdoptionCount`)
  - Low-End Device Share (`lowEndDeviceCount`)
  - Stream Errors (`totalStreamErrors`), Fallbacks (`totalFallbacks`), Quality Drops (`totalQualityDrops`), Zero-Result Searches (`totalZeroResultSearches`).

### 2. Genres, Versions & Devices Intelligence (New V2 Tab / Section)
Use the new `v0.3.2` arrays & fields to give actionable product insight for improving the APK:
- **Top Played Genres (`topPlayedGenres`):** Horizontal Lemon-filled progress bars showing what users *actually play* (`playedGenres`).
- **Top Picked Favorite Genres (`topFavoriteGenres`):** Ranked pills comparing onboarding/profile picks (`favoriteGenres`) against actual `playedGenres` so gaps stand out immediately.
- **App Version Rollout (`versionBreakdown`):** Breakdown by `appVersion` (e.g., `0.3.2` vs `0.1.9`) so you can track upgrades live.
- **Device & Android OS Breakdown (`topDevices`, `osBreakdown`):** Clean ranked tables with `isLowEndDevice` warning pills.
- **Taste Pulse Inspector (Optional Lookup Card):** Quick search input by normalized genre key (e.g., `amapiano`, `afrobeats`, `global`, `hip_hop`) calling `fetchTasteGroupPulse(groupKey)` to view `topArtists`, `topQueries`, `topTracks`, and `sampleCount`. *(Note: Firestore rules allow single-doc `get` by group key, not `list`.)*

### 3. Remote Control & End-of-Beta Lock (`app_config/beta_control`)
Keep full parity with `SCHEMA.md`:
- Live status badge (`OFF` / `SOFT NOTICE` / `HARD BLOCKING LOCK`).
- Controls for `enabled`, `blocking`, `minSupportedVersionCode` (quick preset buttons: `0 = All builds`, `20 = Lock v0.1.9 & older`, `33 = Lock v0.3.2 & older`), `title`, `message`, `buttonText`, `redirectUrl`.
- **Side-by-Side Live Mobile Preview:** Render a miniature Lumi Android phone modal in Lemonish styling updating in real time as you type, plus **"Publish Live Control"** (`saveBetaControl`) and quick **"Trigger End-of-Beta Lock"** button.

### 4. Tester Reviews & Feedback Inbox (`beta_feedback`)
- Summary strip: `averageRating` (1–5 stars in `#F59E2D`), `feedbackCount`, `usefulnessBreakdown` (`very_useful`, `somewhat_useful`, `needs_work`), and `topFeedbackTags`.
- Filterable review cards showing star rating, usefulness pill, tags, comment, anonymous `deviceName` + `androidVersion` + `appVersion`, timestamp, and **Delete** button (`deleteBetaFeedback(id)`) with confirmation.

---

## PART 4: NON-NEGOTIABLE GUARDRAILS
- Never import `firebase-config.json` with deprecated `assert { type: "json" }` syntax if bundling with Vite/Next.js — the updated `lumi-admin-sdk.mjs` already exports browser-safe ESM constants cleanly.
- Never show raw emails or personal user PII; Lumi telemetry is strictly anonymous by `installId`.
- Enforce client-side validation matching `firestore.rules` before writing `app_config/beta_control` (`title` 1–120 chars, `message` 1–600 chars, `buttonText` 1–50 chars, `redirectUrl` empty or `https://...`).
