Update my existing **Lumi Admin Panel** to **V2** using every file in `admin panel v2 update/`.

READ FIRST, in this order:
1. `lemonish_style.md` (complete Lemonish dark/light design tokens, chunky lip card rules, and V2 UI spec)
2. `SCHEMA.md` (updated `v0.3.2` Firestore contract)
3. `lumi-admin-sdk.mjs` (drop-in browser-safe ESM SDK with live subscriptions & V2 analytics)
4. `firebase-config.json`, `firestore.rules`, and `beta_control.default.json`

HARD RULES:
1. Keep the exact named Firestore database ID: `ai-studio-android-lumi-6c0bf2ea-20fa-41fb-b7da-e89eeb10fc37` via `getFirestore(app, FIRESTORE_DATABASE_ID)` (NEVER `(default)`).
2. Preserve Google Sign-In (`inammdletye1@gmail.com`), Remote Update / End-of-Beta Lock (`app_config/beta_control`), Live Analytics (`beta_daily_pings`), and Feedback Inbox (`beta_feedback`).
3. Add all V2 `v0.3.2` metrics from `lumi-admin-sdk.mjs`: Live Active Right Now (`activeRightNowEstimate` from 90s heartbeats), Active Play Time vs Foreground Time, Returning Users & Retention %, Favorite vs Played Genres charts, App Version rollout breakdown, and optional `taste_group_pulse` group lookup.
4. Apply the **Lemonish Style** from `lemonish_style.md` (`#0A0E09` canvas, `#151B13` cards with `#0D110B` solid bottom lip, `#C2F73E` Lemon-Lime primary buttons with `#729C0E` lip, `#101B08` ink, Nunito 800/900 typography, and optional Light Lemonish toggle).
5. Use only real Firestore data from `lumi-admin-sdk.mjs` — never hardcode fake numbers.
