# Lumi Admin Panel V2 (v0.3.2) — Firestore Database Contract

**CRITICAL:** Always initialize Firestore using the exact named database ID (NEVER the `(default)` database):
```js
import { getFirestore } from "firebase/firestore";
const db = getFirestore(app, "ai-studio-android-lumi-6c0bf2ea-20fa-41fb-b7da-e89eeb10fc37");
```

---

## 1. Document: `app_config/beta_control`
Remote kill-switch, End-of-Beta redirect lock, or dismissible notice.
- **Read access:** Anyone (`allow get: if true`), so Lumi APKs check remote config without requiring sign-in.
- **Write access:** Verified Admin Google Sign-In only (`inammdletye1@gmail.com` or UID present in `/admins/{uid}`).

| Field | Type | Constraints / Values | Notes |
| --- | --- | --- | --- |
| `enabled` | `boolean` | Required | Set `false` to disable all remote popups |
| `blocking` | `boolean` | Required | `true` = non-dismissible End-of-Beta modal; `false` = dismissible notice |
| `minSupportedVersionCode` | `number (int)` | `0 .. 100000` | `0` applies to all builds; `32` locks `< 32` (older than `v0.3.2`); `33` locks `<= v0.3.2` |
| `title` | `string` | `1 .. 120` chars | Modal headline |
| `message` | `string` | `1 .. 600` chars | Modal message body |
| `buttonText` | `string` | `1 .. 50` chars | CTA button label (e.g. `"Get Final Release"`) |
| `redirectUrl` | `string` | `""` or `^https://.*` (`<= 500` chars) | HTTPS URL opened when user taps CTA |
| `updatedAt` | `Timestamp` | `serverTimestamp()` (`<= request.time`) | Required on every write |

---

## 2. Collection: `beta_daily_pings/{installId}_{dateKey}`
Anonymous daily device, retention, live heartbeat, and music genre analytics sent by Lumi `v0.3.2` (`versionCode 32`).
- **Create / Update access:** App clients write/update only their own daily document (`{installId}_{YYYY-MM-DD}`).
- **Read / List / Delete access:** Admin only (`isAdmin()`).

| Field | Type | Description |
| --- | --- | --- |
| `installId` | `string` | Random per-install ID (`inst_...`, immutable, 8..64 chars) |
| `dateKey` | `string` | UTC `YYYY-MM-DD` (immutable) |
| `deviceName` | `string` | Anonymous manufacturer + model (e.g. `"Samsung SM-A035F"`) |
| `androidVersion` | `string` | e.g. `"Android 14 (SDK 34)"` |
| `appVersion` | `string` | e.g. `"0.3.2"` |
| `appVersionCode` | `number (int)` | e.g. `32` |
| `isLowEndDevice` | `boolean` | True if Lumi low-end optimizer activated |
| `sessionCount` | `number (int)` | Total sessions opened on that install (`>= 1`) |
| `tracksPlayedCount` | `number (int)` | Cumulative tracks played on that install |
| `usedFloatingOrb` | `boolean` | True if Floating Lumi Bubble enabled or overlay permission granted |
| `floatingBubbleEnabled` | `boolean` | Current Floating Lumi Bubble preference state |
| `usedTripleVolume` | `boolean` | True if 3x Volume trigger enabled |
| `downloadsCount` | `number (int)` | Permanent Vault downloads count |
| `cachedTrackCount` | `number (int)` | Temporary cached tracks count |
| `streamErrorCount` | `number (int)` | Stream resolution errors encountered |
| `fallbackCount` | `number (int)` | Optional stream fallback count |
| `qualityDropCount` | `number (int)` | Optional adaptive bitrate step-downs |
| `zeroResultSearchCount` | `number (int)` | Optional searches returning 0 results |
| `volumeSuppressionCount` | `number (int)` | Optional volume-shortcut suppressions |
| `favoriteGenresCount` | `number (int)` | Count of selected favorite genres (`0..10`) |
| `timeSpentSeconds` | `number (int)` | Cumulative foreground app time on `dateKey` (`0..86400`) |
| `activePlaySeconds` | `number (int)` | Cumulative active audio playback time on `dateKey` (`0..86400`) |
| `returnDaysCount` | `number (int)` | Distinct calendar days this install has returned (`1..10000`) |
| `isReturningUser` | `boolean` | True once `returnDaysCount > 1` or returning on a later day |
| `firstSeenDateKey` | `string` | UTC `YYYY-MM-DD` when install first launched |
| `favoriteGenres` | `string[]` | Selected favorite genres (up to 10 strings) |
| `playedGenres` | `string[]` | Top genres actually played by the listener (up to 15 strings) |
| `topArtistsCount` | `number (int)` | Count of active favorite/learned artists (`0..100`) |
| `heartbeatCount` | `number (int)` | Periodic 90s live engagement heartbeats sent today (`0..10000`) |
| `createdAt` | `Timestamp` | Server timestamp (immutable after create) |
| `updatedAt` | `Timestamp` | Server timestamp updated on live heartbeats & pause flush |

---

## 3. Collection: `beta_feedback/{feedbackId}`
Anonymous tester star ratings, usefulness votes, feature tags, and comments.
- **Create access:** App clients (`allow create`).
- **Read / List / Update / Delete access:** Admin only (`isAdmin()`).

| Field | Type | Constraints / Values |
| --- | --- | --- |
| `installId` | `string` | Random anonymous install ID (`inst_...`) |
| `rating` | `number (int)` | `1 .. 5` |
| `usefulness` | `string` | `"very_useful"` \| `"somewhat_useful"` \| `"needs_work"` |
| `tags` | `string[]` | Up to 6 selected tags |
| `comment` | `string` | `0 .. 600` chars |
| `deviceName` | `string` | Anonymous manufacturer + model |
| `androidVersion` | `string` | Android OS version + SDK |
| `appVersion` | `string` | e.g. `"0.3.2"` |
| `appVersionCode` | `number (int)` | e.g. `32` |
| `createdAt` | `Timestamp` | `serverTimestamp()` |

---

## 4. Collection: `taste_group_pulse/{groupId}`
Anonymous genre-clustered trending artists, queries, and tracks shared across installs.
- **Read access:** Single-document `get` by normalized genre key (`^[a-z0-9_]{1,36}$`, e.g., `global`, `amapiano`, `afrobeats`, `hip_hop`). `allow list: if false` to protect collection enumeration.
- **Delete access:** Admin only (`isAdmin()`).

| Field | Type | Description |
| --- | --- | --- |
| `groupKey` | `string` | Normalized genre key matching document ID |
| `topArtists` | `string[]` | Up to 15 anonymized popular artists |
| `topQueries` | `string[]` | Up to 15 anonymized popular search queries |
| `topTracks` | `string[]` | Up to 15 anonymized popular track titles |
| `sampleCount` | `number (int)` | Anonymous sample count |
| `updatedAt` | `Timestamp` | Server update timestamp |
