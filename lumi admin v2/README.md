# Lumi Admin Panel V2 Update (`v0.3.2` / `versionCode 32`)

This folder contains the **Lemonish Style prompt** and all **updated backend/SDK files** needed to upgrade your existing Lumi Admin Panel to match **Lumi Android `v0.3.2`**.

## Files You Need to Update in Your Admin Panel Project

1. **`lumi-admin-sdk.mjs`** *(Replace in your admin panel)*
   - Removed deprecated `assert { type: "json" }` syntax so it works cleanly in Vite, Next.js, and modern browsers.
   - Added real-time `onSnapshot` listeners (`subscribeDailyPings`, `subscribeBetaFeedback`) so your dashboard updates automatically as Lumi sends 90-second heartbeats.
   - Upgraded `computeBetaAnalytics()` with **V2 analytics**:
     - `activeRightNowEstimate` (active in last 5 minutes)
     - `returningUsersCount` & `returnRatePercent`
     - `totalPlayTimeSeconds` & `avgPlaySecondsPerPing` (`activePlaySeconds`)
     - `totalForegroundSeconds` & `avgForegroundSecondsPerPing` (`timeSpentSeconds`)
     - `topFavoriteGenres` & `topPlayedGenres`
     - `versionBreakdown` (`0.3.2` vs older versions)
     - `totalHeartbeats`, `totalFallbacks`, `totalQualityDrops`, `totalZeroResultSearches`
     - `usefulnessBreakdown` & `topFeedbackTags`
   - Added `fetchTasteGroupPulse(groupKey)` and `formatDurationHuman(seconds)`.

2. **`firebase-config.json`** *(Replace in your admin panel)*
   - Updated `androidApp` target metadata to `versionName: "0.3.2"` and `versionCode: 32`.
   - Kept the exact `projectId`, `apiKey`, `authDomain`, `adminEmail`, and named `firestoreDatabaseId` (`ai-studio-android-lumi-6c0bf2ea-20fa-41fb-b7da-e89eeb10fc37`).

3. **`SCHEMA.md`** *(Reference / attach for your Web AI)*
   - Documents all new `v0.3.2` fields on `beta_daily_pings` (`activePlaySeconds`, `returnDaysCount`, `isReturningUser`, `firstSeenDateKey`, `favoriteGenres`, `playedGenres`, `topArtistsCount`, `heartbeatCount`, `floatingBubbleEnabled`) and `taste_group_pulse`.

4. **`firestore.rules`** *(Already deployed to your live Firebase database)*
   - Exact copy of the security rules currently live on `ai-studio-android-lumi-6c0bf2ea-20fa-41fb-b7da-e89eeb10fc37`. You do **not** need to re-deploy unless you edit rules later.

5. **`beta_control.default.json`** *(Reference payloads)*
   - Updated examples for `v0.3.2` (`minSupportedVersionCode: 33` to lock `0.3.2` and older when ready).

6. **`lemonish_style.md` & `01_PASTE_THIS_PROMPT.md`** *(Prompt + Design Spec)*
   - Upload this folder to your Admin Panel Web AI and paste `01_PASTE_THIS_PROMPT.md` (or `lemonish_style.md`) to restyle and wire up V2 in one pass.
