import { initializeApp, getApps } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
} from "firebase/auth";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  onSnapshot,
  collection,
  getDocs,
  orderBy,
  query,
  limit,
  serverTimestamp,
  deleteDoc,
} from "firebase/firestore";

// Browser/Vite/Next-safe constants mirrored from firebase-config.json
export const LUMI_FIREBASE_CONFIG = {
  apiKey: "AIzaSyBkyCy96ukcdxuWrf8vwAPDGh0FaBokeDY",
  authDomain: "gen-lang-client-0051593501.firebaseapp.com",
  projectId: "gen-lang-client-0051593501",
  storageBucket: "gen-lang-client-0051593501.firebasestorage.app",
  messagingSenderId: "870548002160",
};

export const FIRESTORE_DATABASE_ID =
  "ai-studio-android-lumi-6c0bf2ea-20fa-41fb-b7da-e89eeb10fc37";
export const ADMIN_EMAIL = "inammdletye1@gmail.com";

export function getLumiFirebaseServices() {
  const app = getApps().length ? getApps()[0] : initializeApp(LUMI_FIREBASE_CONFIG);
  const auth = getAuth(app);
  // CRITICAL: Always pass the named database ID (never default database)
  const db = getFirestore(app, FIRESTORE_DATABASE_ID);
  return { app, auth, db };
}

export async function signInAdminWithGoogle() {
  const { auth } = getLumiFirebaseServices();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ login_hint: ADMIN_EMAIL, prompt: "select_account" });
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function signOutAdmin() {
  const { auth } = getLumiFirebaseServices();
  await signOut(auth);
}

export function observeAdminAuth(callback) {
  const { auth } = getLumiFirebaseServices();
  return onAuthStateChanged(auth, callback);
}

export function subscribeBetaControl(onChange, onError) {
  const { db } = getLumiFirebaseServices();
  const ref = doc(db, "app_config", "beta_control");
  return onSnapshot(
    ref,
    (snap) => onChange(snap.exists() ? snap.data() : null),
    (err) => onError?.(err)
  );
}

export async function getBetaControl() {
  const { db } = getLumiFirebaseServices();
  const snap = await getDoc(doc(db, "app_config", "beta_control"));
  return snap.exists() ? snap.data() : null;
}

export async function saveBetaControl({
  enabled,
  blocking,
  minSupportedVersionCode = 0,
  title = "Lumi Update Available",
  message = "Thank you for using LUMI. A newer version is available here.",
  buttonText = "Get Final Release",
  redirectUrl = "",
}) {
  const { db } = getLumiFirebaseServices();
  const cleanUrl = String(redirectUrl || "").trim().slice(0, 500);
  if (cleanUrl && !cleanUrl.startsWith("https://")) {
    throw new Error("redirectUrl must be empty or start with https://");
  }
  await setDoc(doc(db, "app_config", "beta_control"), {
    enabled: Boolean(enabled),
    blocking: Boolean(blocking),
    minSupportedVersionCode: Math.max(0, Math.min(100000, Number(minSupportedVersionCode) || 0)),
    title: String(title || "").trim().slice(0, 120) || "Lumi Update Available",
    message: String(message || "").trim().slice(0, 600) || "Thank you for using LUMI.",
    buttonText: String(buttonText || "").trim().slice(0, 50) || "Get Final Release",
    redirectUrl: cleanUrl,
    updatedAt: serverTimestamp(),
  });
}

export async function triggerEndOfBetaLock({
  redirectUrl,
  message = "Thank you for using LUMI. This test version has concluded — get the latest release here.",
  title = "Final Release Available",
  buttonText = "Get Final Release",
  minSupportedVersionCode = 33,
}) {
  return saveBetaControl({
    enabled: true,
    blocking: true,
    minSupportedVersionCode,
    title,
    message,
    buttonText,
    redirectUrl,
  });
}

export async function fetchDailyPings(maxRows = 500) {
  const { db } = getLumiFirebaseServices();
  const q = query(collection(db, "beta_daily_pings"), orderBy("updatedAt", "desc"), limit(maxRows));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export function subscribeDailyPings(onChange, onError, maxRows = 500) {
  const { db } = getLumiFirebaseServices();
  const q = query(collection(db, "beta_daily_pings"), orderBy("updatedAt", "desc"), limit(maxRows));
  return onSnapshot(
    q,
    (snap) => onChange(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    (err) => onError?.(err)
  );
}

export async function fetchBetaFeedback(maxRows = 200) {
  const { db } = getLumiFirebaseServices();
  const q = query(collection(db, "beta_feedback"), orderBy("createdAt", "desc"), limit(maxRows));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export function subscribeBetaFeedback(onChange, onError, maxRows = 200) {
  const { db } = getLumiFirebaseServices();
  const q = query(collection(db, "beta_feedback"), orderBy("createdAt", "desc"), limit(maxRows));
  return onSnapshot(
    q,
    (snap) => onChange(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    (err) => onError?.(err)
  );
}

export async function deleteBetaFeedback(feedbackId) {
  const { db } = getLumiFirebaseServices();
  await deleteDoc(doc(db, "beta_feedback", feedbackId));
}

export async function fetchTasteGroupPulse(groupKey = "global") {
  const { db } = getLumiFirebaseServices();
  const normalized = String(groupKey || "global")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 36) || "global";
  const snap = await getDoc(doc(db, "taste_group_pulse", normalized));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export function formatDurationHuman(totalSeconds = 0) {
  const secs = Math.max(0, Math.round(Number(totalSeconds) || 0));
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function toMillis(ts) {
  if (!ts) return 0;
  if (typeof ts.toMillis === "function") return ts.toMillis();
  if (typeof ts.seconds === "number") return ts.seconds * 1000;
  const parsed = Date.parse(ts);
  return Number.isNaN(parsed) ? 0 : parsed;
}

export function computeBetaAnalytics(pings = [], feedbackList = [], nowMs = Date.now()) {
  const uniqueDevices = new Set();
  const returningDevices = new Set();
  const liveActiveInstalls = new Set();
  const dauByDate = {};
  const deviceCounts = {};
  const osCounts = {};
  const versionCounts = {};
  const favoriteGenreCounts = {};
  const playedGenreCounts = {};
  const orbEnabledInstalls = new Set();
  const downloadsUsers = new Set();
  const lowEndInstalls = new Set();

  let totalErrors = 0;
  let totalFallbacks = 0;
  let totalQualityDrops = 0;
  let totalZeroResultSearches = 0;
  let totalForegroundSeconds = 0;
  let totalPlayTimeSeconds = 0;
  let totalSessions = 0;
  let totalTracksPlayed = 0;
  let totalHeartbeats = 0;

  const todayKey = new Date(nowMs).toISOString().slice(0, 10);
  const fiveMinutesAgoMs = nowMs - 5 * 60 * 1000;

  for (const p of pings) {
    if (p.installId) {
      uniqueDevices.add(p.installId);
      if (p.isReturningUser || Number(p.returnDaysCount || 1) > 1) {
        returningDevices.add(p.installId);
      }
      const updatedMs = toMillis(p.updatedAt);
      if (updatedMs >= fiveMinutesAgoMs) {
        liveActiveInstalls.add(p.installId);
      }
    }
    if (p.dateKey) {
      dauByDate[p.dateKey] = dauByDate[p.dateKey] || new Set();
      if (p.installId) dauByDate[p.dateKey].add(p.installId);
    }

    const dev = p.deviceName || "Unknown Device";
    deviceCounts[dev] = (deviceCounts[dev] || 0) + 1;

    const os = p.androidVersion || "Unknown Android";
    osCounts[os] = (osCounts[os] || 0) + 1;

    const ver = p.appVersion ? `v${p.appVersion}` : "Unknown";
    versionCounts[ver] = (versionCounts[ver] || 0) + 1;

    if ((p.usedFloatingOrb || p.floatingBubbleEnabled) && p.installId) {
      orbEnabledInstalls.add(p.installId);
    }
    if (Number(p.downloadsCount || 0) > 0 && p.installId) {
      downloadsUsers.add(p.installId);
    }
    if (p.isLowEndDevice && p.installId) {
      lowEndInstalls.add(p.installId);
    }

    totalErrors += Number(p.streamErrorCount || 0);
    totalFallbacks += Number(p.fallbackCount || 0);
    totalQualityDrops += Number(p.qualityDropCount || 0);
    totalZeroResultSearches += Number(p.zeroResultSearchCount || 0);
    totalForegroundSeconds += Number(p.timeSpentSeconds || 0);
    totalPlayTimeSeconds += Number(p.activePlaySeconds || 0);
    totalSessions += Number(p.sessionCount || 0);
    totalTracksPlayed += Number(p.tracksPlayedCount || 0);
    totalHeartbeats += Number(p.heartbeatCount || 0);

    if (Array.isArray(p.favoriteGenres)) {
      for (const g of p.favoriteGenres) {
        const clean = String(g || "").trim();
        if (clean) favoriteGenreCounts[clean] = (favoriteGenreCounts[clean] || 0) + 1;
      }
    }
    if (Array.isArray(p.playedGenres)) {
      for (const g of p.playedGenres) {
        const clean = String(g || "").trim();
        if (clean) playedGenreCounts[clean] = (playedGenreCounts[clean] || 0) + 1;
      }
    }
  }

  const ratings = feedbackList.map((f) => Number(f.rating || 0)).filter((r) => r >= 1 && r <= 5);
  const avgRating = ratings.length
    ? Number((ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(2))
    : 0;

  const usefulnessBreakdown = { very_useful: 0, somewhat_useful: 0, needs_work: 0 };
  const feedbackTagCounts = {};
  for (const fb of feedbackList) {
    if (fb.usefulness && Object.prototype.hasOwnProperty.call(usefulnessBreakdown, fb.usefulness)) {
      usefulnessBreakdown[fb.usefulness] += 1;
    }
    if (Array.isArray(fb.tags)) {
      for (const t of fb.tags) {
        const clean = String(t || "").trim();
        if (clean) feedbackTagCounts[clean] = (feedbackTagCounts[clean] || 0) + 1;
      }
    }
  }

  const pingCount = Math.max(pings.length, 1);
  const uniqueCount = uniqueDevices.size;
  const returnRatePercent =
    uniqueCount > 0 ? Number(((returningDevices.size / uniqueCount) * 100).toFixed(1)) : 0;

  const sortedDates = Object.keys(dauByDate).sort();
  const dailyActiveUsers = Object.fromEntries(
    sortedDates.map((date) => [date, dauByDate[date].size])
  );

  return {
    totalUniqueInstalls: uniqueCount,
    activeTodayCount: dauByDate[todayKey] ? dauByDate[todayKey].size : 0,
    activeRightNowEstimate: liveActiveInstalls.size,
    returningUsersCount: returningDevices.size,
    returnRatePercent,
    dailyActiveUsers,
    totalForegroundSeconds,
    avgForegroundSecondsPerPing: Math.round(totalForegroundSeconds / pingCount),
    totalPlayTimeSeconds,
    avgPlaySecondsPerPing: Math.round(totalPlayTimeSeconds / pingCount),
    totalHeartbeats,
    totalSessions,
    totalTracksPlayed,
    topFavoriteGenres: Object.entries(favoriteGenreCounts).sort((a, b) => b[1] - a[1]),
    topPlayedGenres: Object.entries(playedGenreCounts).sort((a, b) => b[1] - a[1]),
    versionBreakdown: Object.entries(versionCounts).sort((a, b) => b[1] - a[1]),
    topDevices: Object.entries(deviceCounts).sort((a, b) => b[1] - a[1]),
    osBreakdown: Object.entries(osCounts).sort((a, b) => b[1] - a[1]),
    orbAdoptionCount: orbEnabledInstalls.size,
    offlineDownloadAdoptionCount: downloadsUsers.size,
    lowEndDeviceCount: lowEndInstalls.size,
    totalStreamErrors: totalErrors,
    totalFallbacks,
    totalQualityDrops,
    totalZeroResultSearches,
    feedbackCount: feedbackList.length,
    averageRating: avgRating,
    usefulnessBreakdown,
    topFeedbackTags: Object.entries(feedbackTagCounts).sort((a, b) => b[1] - a[1]),
  };
}
