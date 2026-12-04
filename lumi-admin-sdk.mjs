import { initializeApp, getApps } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  getRedirectResult,
  signOut,
  onAuthStateChanged,
} from "firebase/auth";
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  onSnapshot,
  collection,
  getDocs,
  getDocsFromServer,
  orderBy,
  query,
  limit,
  serverTimestamp,
  deleteDoc,
  writeBatch,
} from "firebase/firestore";

const appletModules = import.meta.glob("./firebase-applet-config.json", { eager: true });
const appletConfig = appletModules["./firebase-applet-config.json"]?.default || {};
import legacyConfig from "./firebase-config.json";

// Browser/Vite-safe constants mirrored from firebase-applet-config.json + firebase-config.json
export const LUMI_FIREBASE_CONFIG = {
  apiKey: import.meta.env?.VITE_FIREBASE_API_KEY || appletConfig.apiKey || legacyConfig.apiKey,
  authDomain: appletConfig.authDomain || legacyConfig.authDomain,
  projectId: appletConfig.projectId || legacyConfig.projectId,
  storageBucket: appletConfig.storageBucket || legacyConfig.storageBucket,
  messagingSenderId: appletConfig.messagingSenderId || legacyConfig.projectNumber,
  ...(appletConfig.appId ? { appId: appletConfig.appId } : {}),
};

export const FIRESTORE_DATABASE_ID =
  appletConfig.firestoreDatabaseId ||
  legacyConfig.firestoreDatabaseId ||
  "ai-studio-android-lumi-6c0bf2ea-20fa-41fb-b7da-e89eeb10fc37";
export const ADMIN_EMAIL = legacyConfig.adminEmail || "inammdletye1@gmail.com";

export const OperationType = {
  CREATE: "create",
  UPDATE: "update",
  DELETE: "delete",
  LIST: "list",
  GET: "get",
  WRITE: "write",
};

export function handleFirestoreError(error, operationType, path) {
  const { auth } = getLumiFirebaseServices();
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId ?? null,
          email: provider.email ?? null,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(error instanceof Error ? error.message : JSON.stringify(errInfo));
}

export function getLumiFirebaseServices() {
  const app = getApps().length ? getApps()[0] : initializeApp(LUMI_FIREBASE_CONFIG);
  const auth = getAuth(app);
  // CRITICAL: Always pass the named database ID (never default database)
  const db = getFirestore(app, FIRESTORE_DATABASE_ID);
  return { app, auth, db };
}

export async function testFirestoreConnection() {
  const { db } = getLumiFirebaseServices();
  try {
    await getDocFromServer(doc(db, "app_config", "beta_control"));
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.error("Please check your Firebase configuration — Firestore client is offline.");
    }
  }
}

testFirestoreConnection();

let inFlightSignInPromise = null;

export async function signInAdminWithGoogle() {
  if (inFlightSignInPromise) {
    return inFlightSignInPromise;
  }
  const { auth } = getLumiFirebaseServices();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ login_hint: ADMIN_EMAIL, prompt: "select_account" });

  // Call signInWithPopup synchronously in click handler to preserve browser user gesture
  inFlightSignInPromise = signInWithPopup(auth, provider)
    .then((cred) => cred.user)
    .finally(() => {
      inFlightSignInPromise = null;
    });

  return inFlightSignInPromise;
}

export async function signOutAdmin() {
  const { auth } = getLumiFirebaseServices();
  await signOut(auth);
}

export function observeAdminAuth(callback) {
  const { auth } = getLumiFirebaseServices();
  getRedirectResult(auth).catch((err) => {
    console.error("Redirect sign-in error:", err);
  });
  return onAuthStateChanged(auth, callback);
}

export function subscribeBetaControl(onChange, onError) {
  const { db } = getLumiFirebaseServices();
  const path = "app_config/beta_control";
  const ref = doc(db, "app_config", "beta_control");
  return onSnapshot(
    ref,
    (snap) => onChange(snap.exists() ? snap.data() : null),
    (err) => {
      try {
        handleFirestoreError(err, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped);
      }
    }
  );
}

export async function getBetaControl() {
  const { db } = getLumiFirebaseServices();
  const path = "app_config/beta_control";
  try {
    const snap = await getDoc(doc(db, "app_config", "beta_control"));
    return snap.exists() ? snap.data() : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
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
  const path = "app_config/beta_control";
  const cleanUrl = String(redirectUrl || "").trim().slice(0, 500);
  if (cleanUrl && !cleanUrl.startsWith("https://")) {
    throw new Error("Redirect URL must be empty or start with https://");
  }
  const cleanTitle = String(title || "").trim().slice(0, 120) || "Lumi Update Available";
  const cleanMessage = String(message || "").trim().slice(0, 600) || "Thank you for using LUMI.";
  const cleanButton = String(buttonText || "").trim().slice(0, 50) || "Get Final Release";
  const cleanVersion = Math.max(0, Math.min(100000, Math.round(Number(minSupportedVersionCode) || 0)));

  try {
    await setDoc(doc(db, "app_config", "beta_control"), {
      enabled: Boolean(enabled),
      blocking: Boolean(blocking),
      minSupportedVersionCode: cleanVersion,
      title: cleanTitle,
      message: cleanMessage,
      buttonText: cleanButton,
      redirectUrl: cleanUrl,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function triggerEndOfBetaLock({
  redirectUrl = "",
  message = "Thank you for using LUMI. This beta test version has concluded — get the official release here.",
  title = "Final Release Available",
  buttonText = "Get Official Release",
  minSupportedVersionCode = 36,
} = {}) {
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

export async function fetchDailyPings(maxRows = 2000) {
  const { db } = getLumiFirebaseServices();
  const path = "beta_daily_pings";
  try {
    const q = query(collection(db, path), orderBy("updatedAt", "desc"), limit(maxRows));
    const snap = await getDocsFromServer(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export function subscribeDailyPings(onChange, onError, maxRows = 2000) {
  const { db } = getLumiFirebaseServices();
  const path = "beta_daily_pings";
  const q = query(collection(db, path), orderBy("updatedAt", "desc"), limit(maxRows));
  return onSnapshot(
    q,
    (snap) => onChange(snap.docs.map((d) => ({ id: d.id, ...d.data() })), snap.metadata),
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped);
      }
    }
  );
}

export async function fetchBetaFeedback(maxRows = 500) {
  const { db } = getLumiFirebaseServices();
  const path = "beta_feedback";
  try {
    const q = query(collection(db, path), orderBy("createdAt", "desc"), limit(maxRows));
    const snap = await getDocsFromServer(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export function subscribeBetaFeedback(onChange, onError, maxRows = 500) {
  const { db } = getLumiFirebaseServices();
  const path = "beta_feedback";
  const q = query(collection(db, path), orderBy("createdAt", "desc"), limit(maxRows));
  return onSnapshot(
    q,
    (snap) => onChange(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped);
      }
    }
  );
}

export async function deleteBetaFeedback(feedbackId) {
  const { db } = getLumiFirebaseServices();
  const path = `beta_feedback/${feedbackId}`;
  try {
    await deleteDoc(doc(db, "beta_feedback", feedbackId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchCrashReports(maxRows = 250) {
  const { db } = getLumiFirebaseServices();
  const path = "beta_crash_reports";
  try {
    const q = query(collection(db, path), orderBy("createdAt", "desc"), limit(maxRows));
    const snap = await getDocsFromServer(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export function subscribeCrashReports(onChange, onError, maxRows = 250) {
  const { db } = getLumiFirebaseServices();
  const path = "beta_crash_reports";
  const q = query(collection(db, path), orderBy("createdAt", "desc"), limit(maxRows));
  return onSnapshot(
    q,
    (snap) => onChange(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped);
      }
    }
  );
}

export async function deleteCrashReport(reportId) {
  const { db } = getLumiFirebaseServices();
  const path = `beta_crash_reports/${reportId}`;
  try {
    await deleteDoc(doc(db, "beta_crash_reports", reportId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function clearAllCrashReports() {
  const { db } = getLumiFirebaseServices();
  const path = "beta_crash_reports";
  let deletedCount = 0;
  try {
    while (true) {
      const snap = await getDocs(query(collection(db, path), limit(450)));
      if (snap.empty) break;
      const batch = writeBatch(db);
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
      deletedCount += snap.size;
      if (snap.size < 450) break;
    }
    return deletedCount;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function clearAllDailyPings() {
  const { db } = getLumiFirebaseServices();
  const path = "beta_daily_pings";
  let deletedCount = 0;
  try {
    while (true) {
      const snap = await getDocs(query(collection(db, path), limit(450)));
      if (snap.empty) break;
      const batch = writeBatch(db);
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
      deletedCount += snap.size;
      if (snap.size < 450) break;
    }
    return deletedCount;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function clearAllBetaFeedback() {
  const { db } = getLumiFirebaseServices();
  const path = "beta_feedback";
  let deletedCount = 0;
  try {
    while (true) {
      const snap = await getDocs(query(collection(db, path), limit(450)));
      if (snap.empty) break;
      const batch = writeBatch(db);
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
      deletedCount += snap.size;
      if (snap.size < 450) break;
    }
    return deletedCount;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchTasteGroupPulse(groupKey = "global") {
  const { db } = getLumiFirebaseServices();
  const normalized =
    String(groupKey || "global")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 36) || "global";
  const path = `taste_group_pulse/${normalized}`;
  try {
    const snap = await getDocFromServer(doc(db, "taste_group_pulse", normalized));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function clearTastePulseQueries(groupKey = "global") {
  const { db } = getLumiFirebaseServices();
  const normalized =
    String(groupKey || "global")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 36) || "global";
  const path = `taste_group_pulse/${normalized}`;
  try {
    const ref = doc(db, "taste_group_pulse", normalized);
    const snap = await getDocFromServer(ref);
    if (!snap.exists()) return false;
    const existing = snap.data();
    await setDoc(ref, {
      groupKey: normalized,
      topArtists: Array.isArray(existing.topArtists) ? existing.topArtists.slice(0, 15) : [],
      topQueries: [],
      topTracks: Array.isArray(existing.topTracks) ? existing.topTracks.slice(0, 15) : [],
      sampleCount: Math.max(1, Math.min(10000000, Number(existing.sampleCount) || 1)),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteTasteGroupPulse(groupKey = "global") {
  const { db } = getLumiFirebaseServices();
  const normalized =
    String(groupKey || "global")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 36) || "global";
  const path = `taste_group_pulse/${normalized}`;
  try {
    await deleteDoc(doc(db, "taste_group_pulse", normalized));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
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

export function toMillis(ts) {
  if (!ts) return 0;
  if (typeof ts.toMillis === "function") return ts.toMillis();
  if (typeof ts.seconds === "number") return ts.seconds * 1000;
  const parsed = Date.parse(ts);
  return Number.isNaN(parsed) ? 0 : parsed;
}

export function formatRelativeTime(tsMs, nowMs = Date.now()) {
  if (!tsMs) return "Never";
  const diffSec = Math.round((nowMs - tsMs) / 1000);
  if (diffSec < 15) return "Just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

export function computeBetaAnalytics(
  pings = [],
  feedbackList = [],
  crashReportsOrNow = [],
  nowMsParam = Date.now()
) {
  const crashReports = Array.isArray(crashReportsOrNow) ? crashReportsOrNow : [];
  const nowMs = typeof crashReportsOrNow === "number" ? crashReportsOrNow : nowMsParam;

  const dauByDate = {};
  const pingsByDate = {};
  const installMap = new Map();
  const liveActiveInstalls = new Set();
  const liveActiveLastMinuteInstalls = new Set();
  const live30mInstalls = new Set();

  let totalForegroundSeconds = 0;
  let totalPlayTimeSeconds = 0;
  let foregroundReportingPings = 0;
  let playReportingPings = 0;
  let totalHeartbeats = 0;
  let latestPingUpdatedAtMs = 0;

  const todayKey = new Date(nowMs).toISOString().slice(0, 10);
  const oneMinuteAgoMs = nowMs - 60 * 1000;
  const fiveMinutesAgoMs = nowMs - 5 * 60 * 1000;
  const thirtyMinutesAgoMs = nowMs - 30 * 60 * 1000;

  for (const p of pings) {
    const installKey = p.installId || p.id || "unknown";
    const dateKey = p.dateKey || "";
    const updatedAtMs = toMillis(p.updatedAt) || toMillis(p.createdAt);
    if (updatedAtMs > latestPingUpdatedAtMs) {
      latestPingUpdatedAtMs = updatedAtMs;
    }

    const dayForeground = Math.max(0, Number(p.timeSpentSeconds || 0));
    const dayPlay = Math.max(0, Number(p.activePlaySeconds || 0));
    const dayHeartbeats = Math.max(0, Number(p.heartbeatCount || 0));
    if (typeof p.timeSpentSeconds === "number") foregroundReportingPings += 1;
    if (typeof p.activePlaySeconds === "number") playReportingPings += 1;
    totalForegroundSeconds += dayForeground;
    totalPlayTimeSeconds += dayPlay;
    totalHeartbeats += dayHeartbeats;

    if (dateKey) {
      dauByDate[dateKey] = dauByDate[dateKey] || new Set();
      dauByDate[dateKey].add(installKey);
      pingsByDate[dateKey] = (pingsByDate[dateKey] || 0) + 1;
    }

    if (p.installId && updatedAtMs >= oneMinuteAgoMs) {
      liveActiveLastMinuteInstalls.add(p.installId);
    }
    if (p.installId && updatedAtMs >= fiveMinutesAgoMs) {
      liveActiveInstalls.add(p.installId);
    }
    if (p.installId && updatedAtMs >= thirtyMinutesAgoMs) {
      live30mInstalls.add(p.installId);
    }

    const favGenres = Array.isArray(p.favoriteGenres)
      ? p.favoriteGenres.map((g) => String(g || "").trim()).filter(Boolean)
      : [];
    const playGenres = Array.isArray(p.playedGenres)
      ? p.playedGenres.map((g) => String(g || "").trim()).filter(Boolean)
      : [];

    const hasOrbSignal = Boolean(
      p.usedFloatingOrb ||
        p.floatingBubbleEnabled ||
        p.overlayPermissionGranted ||
        Number(p.overlayActivationCount || 0) > 0
    );
    const orbActivations = Math.max(0, Number(p.overlayActivationCount || 0));

    const existing = installMap.get(installKey);
    if (!existing) {
      installMap.set(installKey, {
        installId: installKey,
        latestPing: p,
        latestUpdatedMs: updatedAtMs,
        latestDateKey: dateKey,
        firstSeenDate: p.firstSeenDateKey || dateKey,
        lastSeenDate: dateKey,
        dates: new Set(dateKey ? [dateKey] : []),
        isReturningFlag: Boolean(p.isReturningUser),
        maxReturnDays: Number(p.returnDaysCount || 1),
        usedFloatingOrbEver: hasOrbSignal,
        maxOrbActivations: orbActivations,
        usedTripleVolumeEver: Boolean(p.usedTripleVolume),
        isLowEndDevice: Boolean(p.isLowEndDevice),
        maxSessions: Math.max(0, Number(p.sessionCount || 0)),
        maxTracksPlayed: Math.max(0, Number(p.tracksPlayedCount || 0)),
        maxDownloads: Math.max(0, Number(p.downloadsCount || 0)),
        latestCachedTracks: Math.max(0, Number(p.cachedTrackCount || 0)),
        maxStreamErrors: Math.max(0, Number(p.streamErrorCount || 0)),
        maxFallbacks: Math.max(0, Number(p.fallbackCount || 0)),
        maxQualityDrops: Math.max(0, Number(p.qualityDropCount || 0)),
        maxVolumeSuppressions: Math.max(0, Number(p.volumeSuppressionCount || 0)),
        totalForegroundSeconds: dayForeground,
        totalPlayTimeSeconds: dayPlay,
        totalHeartbeats: dayHeartbeats,
        favoriteGenresSet: new Set(favGenres),
        playedGenresSet: new Set(playGenres),
        isLiveNow: Boolean(p.installId && updatedAtMs >= fiveMinutesAgoMs),
      });
    } else {
      if (dateKey) {
        existing.dates.add(dateKey);
        const candidateFirst = p.firstSeenDateKey || dateKey;
        if (!existing.firstSeenDate || (candidateFirst && candidateFirst < existing.firstSeenDate)) {
          existing.firstSeenDate = candidateFirst;
        }
        if (!existing.lastSeenDate || dateKey > existing.lastSeenDate) {
          existing.lastSeenDate = dateKey;
        }
      }
      if (p.isReturningUser) existing.isReturningFlag = true;
      existing.maxReturnDays = Math.max(existing.maxReturnDays, Number(p.returnDaysCount || 1));
      if (hasOrbSignal) existing.usedFloatingOrbEver = true;
      existing.maxOrbActivations = Math.max(existing.maxOrbActivations, orbActivations);
      if (p.usedTripleVolume) existing.usedTripleVolumeEver = true;
      if (p.isLowEndDevice) existing.isLowEndDevice = true;
      if (p.installId && updatedAtMs >= fiveMinutesAgoMs) existing.isLiveNow = true;

      existing.maxSessions = Math.max(existing.maxSessions, Number(p.sessionCount || 0));
      existing.maxTracksPlayed = Math.max(existing.maxTracksPlayed, Number(p.tracksPlayedCount || 0));
      existing.maxDownloads = Math.max(existing.maxDownloads, Number(p.downloadsCount || 0));
      existing.maxStreamErrors = Math.max(existing.maxStreamErrors, Number(p.streamErrorCount || 0));
      existing.maxFallbacks = Math.max(existing.maxFallbacks, Number(p.fallbackCount || 0));
      existing.maxQualityDrops = Math.max(existing.maxQualityDrops, Number(p.qualityDropCount || 0));
      existing.maxVolumeSuppressions = Math.max(
        existing.maxVolumeSuppressions,
        Number(p.volumeSuppressionCount || 0)
      );

      existing.totalForegroundSeconds += dayForeground;
      existing.totalPlayTimeSeconds += dayPlay;
      existing.totalHeartbeats += dayHeartbeats;

      favGenres.forEach((g) => existing.favoriteGenresSet.add(g));
      playGenres.forEach((g) => existing.playedGenresSet.add(g));

      const isNewer =
        dateKey > existing.latestDateKey ||
        (dateKey === existing.latestDateKey && updatedAtMs >= existing.latestUpdatedMs);
      if (isNewer) {
        existing.latestPing = p;
        existing.latestUpdatedMs = updatedAtMs;
        existing.latestDateKey = dateKey;
        existing.latestCachedTracks = Math.max(0, Number(p.cachedTrackCount || 0));
      }
    }
  }

  const deviceCounts = {};
  const deviceStatsMap = {};
  const osCounts = {};
  const versionCounts = {};
  const favoriteGenreCounts = {};
  const playedGenreCounts = {};

  let returningUsersCount = 0;
  let orbAdoptionCount = 0;
  let floatingBubbleEnabledCount = 0;
  let overlayPermissionGrantedCount = 0;
  let totalOverlayActivations = 0;
  let tripleVolumeAdoptionCount = 0;
  let offlineDownloadAdoptionCount = 0;
  let lowEndDeviceCount = 0;
  let totalSessions = 0;
  let totalTracksPlayed = 0;
  let totalVaultDownloads = 0;
  let totalCachedTracks = 0;
  let totalStreamErrors = 0;
  let installsWithErrorsCount = 0;
  let totalFallbacks = 0;
  let totalQualityDrops = 0;
  let totalVolumeSuppressions = 0;

  const installSummaries = [];

  for (const entry of installMap.values()) {
    const p = entry.latestPing;
    const dev = p.deviceName || "Unknown Device";
    const os = p.androidVersion || "Unknown Android";
    const appVer = p.appVersion
      ? `v${p.appVersion}${p.appVersionCode != null ? ` (${p.appVersionCode})` : ""}`
      : "Unknown";

    deviceCounts[dev] = (deviceCounts[dev] || 0) + 1;
    osCounts[os] = (osCounts[os] || 0) + 1;
    versionCounts[appVer] = (versionCounts[appVer] || 0) + 1;

    entry.favoriteGenresSet.forEach((g) => {
      favoriteGenreCounts[g] = (favoriteGenreCounts[g] || 0) + 1;
    });
    entry.playedGenresSet.forEach((g) => {
      playedGenreCounts[g] = (playedGenreCounts[g] || 0) + 1;
    });

    if (!deviceStatsMap[dev]) {
      deviceStatsMap[dev] = {
        deviceName: dev,
        uniqueInstalls: 0,
        activeDaysTotal: 0,
        sessions: 0,
        tracksPlayed: 0,
        playSeconds: 0,
        errors: 0,
        isLowEndAny: false,
      };
    }
    deviceStatsMap[dev].uniqueInstalls += 1;
    deviceStatsMap[dev].activeDaysTotal += Math.max(entry.dates.size, entry.maxReturnDays);
    deviceStatsMap[dev].sessions += entry.maxSessions;
    deviceStatsMap[dev].tracksPlayed += entry.maxTracksPlayed;
    deviceStatsMap[dev].playSeconds += entry.totalPlayTimeSeconds;
    deviceStatsMap[dev].errors += entry.maxStreamErrors;
    if (entry.isLowEndDevice) deviceStatsMap[dev].isLowEndAny = true;

    const isReturning = entry.isReturningFlag || entry.dates.size > 1 || entry.maxReturnDays > 1;
    if (isReturning) returningUsersCount += 1;
    if (entry.usedFloatingOrbEver) orbAdoptionCount += 1;
    if (p.floatingBubbleEnabled) floatingBubbleEnabledCount += 1;
    if (p.overlayPermissionGranted) overlayPermissionGrantedCount += 1;
    totalOverlayActivations += entry.maxOrbActivations;
    if (entry.usedTripleVolumeEver) tripleVolumeAdoptionCount += 1;
    if (entry.maxDownloads > 0) offlineDownloadAdoptionCount += 1;
    if (entry.isLowEndDevice) lowEndDeviceCount += 1;
    if (entry.maxStreamErrors > 0) installsWithErrorsCount += 1;

    totalSessions += entry.maxSessions;
    totalTracksPlayed += entry.maxTracksPlayed;
    totalVaultDownloads += entry.maxDownloads;
    totalCachedTracks += entry.latestCachedTracks;
    totalStreamErrors += entry.maxStreamErrors;
    totalFallbacks += entry.maxFallbacks;
    totalQualityDrops += entry.maxQualityDrops;
    totalVolumeSuppressions += entry.maxVolumeSuppressions;

    installSummaries.push({
      installId: entry.installId,
      deviceName: dev,
      androidVersion: os,
      appVersion: p.appVersion || "-",
      appVersionCode: p.appVersionCode ?? "-",
      isLowEndDevice: entry.isLowEndDevice,
      isReturning,
      isLiveNow: entry.isLiveNow,
      sessionCount: entry.maxSessions,
      tracksPlayedCount: entry.maxTracksPlayed,
      timeSpentSeconds: entry.totalForegroundSeconds,
      activePlaySeconds: entry.totalPlayTimeSeconds,
      heartbeatCount: entry.totalHeartbeats,
      usedFloatingOrb: entry.usedFloatingOrbEver,
      floatingBubbleEnabled: Boolean(p.floatingBubbleEnabled),
      overlayPermissionGranted: Boolean(p.overlayPermissionGranted),
      overlayActivationCount: entry.maxOrbActivations,
      usedTripleVolume: entry.usedTripleVolumeEver,
      downloadsCount: entry.maxDownloads,
      cachedTrackCount: entry.latestCachedTracks,
      streamErrorCount: entry.maxStreamErrors,
      fallbackCount: entry.maxFallbacks,
      qualityDropCount: entry.maxQualityDrops,
      favoriteGenres: Array.from(entry.favoriteGenresSet),
      playedGenres: Array.from(entry.playedGenresSet),
      activeDays: Math.max(entry.dates.size, entry.maxReturnDays),
      firstSeenDate: entry.firstSeenDate || "-",
      lastSeenDate: entry.lastSeenDate || "-",
      updatedAtMs: entry.latestUpdatedMs,
    });
  }

  installSummaries.sort((a, b) => b.updatedAtMs - a.updatedAtMs);

  let fatalCrashCount = 0;
  let nonFatalErrorCount = 0;
  const crashCategoryCounts = {};
  for (const cr of crashReports) {
    if (cr.isFatal) fatalCrashCount += 1;
    else nonFatalErrorCount += 1;
    const cat = String(cr.category || "uncaught_crash").trim();
    if (cat) crashCategoryCounts[cat] = (crashCategoryCounts[cat] || 0) + 1;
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

  const pingCount = pings.length;
  const uniqueCount = installMap.size;
  const pct = (count) => (uniqueCount > 0 ? Number(((count / uniqueCount) * 100).toFixed(1)) : 0);
  const returnRatePercent = pct(returningUsersCount);

  const sortedDates = Object.keys(dauByDate).sort();
  const dailyActiveUsers = Object.fromEntries(
    sortedDates.map((date) => [date, dauByDate[date].size])
  );
  const latestDauDate = sortedDates.length ? sortedDates[sortedDates.length - 1] : null;
  const latestDauCount = latestDauDate ? dailyActiveUsers[latestDauDate] : 0;
  const activeTodayCount = dauByDate[todayKey] ? dauByDate[todayKey].size : 0;

  return {
    totalUniqueInstalls: uniqueCount,
    totalPingsCount: pingCount,
    activeTodayCount,
    todayUtcKey: todayKey,
    latestDauDate,
    latestDauCount,
    activeRightNowEstimate: liveActiveInstalls.size,
    liveActiveLastMinuteEstimate: liveActiveLastMinuteInstalls.size,
    activeLast30mCount: live30mInstalls.size,
    returningUsersCount,
    returningInstallsCount: returningUsersCount,
    returnRatePercent,
    dailyActiveUsers,
    pingsByDate,
    totalForegroundSeconds,
    avgForegroundSecondsPerPing: foregroundReportingPings
      ? Math.round(totalForegroundSeconds / foregroundReportingPings)
      : 0,
    totalPlayTimeSeconds,
    avgPlaySecondsPerPing: playReportingPings
      ? Math.round(totalPlayTimeSeconds / playReportingPings)
      : 0,
    totalHeartbeats,
    totalSessions,
    avgSessionsPerInstall: uniqueCount ? Number((totalSessions / uniqueCount).toFixed(1)) : 0,
    totalTracksPlayed,
    avgTracksPerInstall: uniqueCount ? Number((totalTracksPlayed / uniqueCount).toFixed(1)) : 0,
    topFavoriteGenres: Object.entries(favoriteGenreCounts).sort((a, b) => b[1] - a[1]),
    topPlayedGenres: Object.entries(playedGenreCounts).sort((a, b) => b[1] - a[1]),
    versionBreakdown: Object.entries(versionCounts).sort((a, b) => b[1] - a[1]),
    topDevices: Object.entries(deviceCounts).sort((a, b) => b[1] - a[1]),
    deviceStats: Object.values(deviceStatsMap).sort((a, b) => b.uniqueInstalls - a.uniqueInstalls),
    osBreakdown: Object.entries(osCounts).sort((a, b) => b[1] - a[1]),
    orbAdoptionCount,
    orbAdoptionRate: pct(orbAdoptionCount),
    floatingBubbleEnabledCount,
    overlayPermissionGrantedCount,
    totalOverlayActivations,
    tripleVolumeAdoptionCount,
    tripleVolumeAdoptionRate: pct(tripleVolumeAdoptionCount),
    offlineDownloadAdoptionCount,
    offlineDownloadAdoptionRate: pct(offlineDownloadAdoptionCount),
    totalVaultDownloads,
    totalCachedTracks,
    lowEndDeviceCount,
    lowEndDeviceRate: pct(lowEndDeviceCount),
    latestPingUpdatedAtMs,
    latestPingAgeLabel: formatRelativeTime(latestPingUpdatedAtMs, nowMs),
    totalStreamErrors,
    installsWithErrorsCount,
    totalFallbacks,
    totalQualityDrops,
    totalVolumeSuppressions,
    totalCrashReports: crashReports.length,
    fatalCrashCount,
    nonFatalErrorCount,
    crashCategoryBreakdown: Object.entries(crashCategoryCounts).sort((a, b) => b[1] - a[1]),
    feedbackCount: feedbackList.length,
    averageRating: avgRating,
    usefulnessBreakdown,
    topFeedbackTags: Object.entries(feedbackTagCounts).sort((a, b) => b[1] - a[1]),
    installSummaries,
  };
}
