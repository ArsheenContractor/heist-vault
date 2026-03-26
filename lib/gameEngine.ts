import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  setDoc,
  type Timestamp,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

export type GameStateDoc = {
  roundActive: boolean;
  startTime: Timestamp | null;
  duration: number; // minutes
  globalEventActive: boolean;
  finalized?: boolean;
};

const GAME_STATE_REF = doc(db, "gameState", "main");
const MAIN_LOCK_IDS = ["algorithm-gate", "neural-grid", "crypto-vault"];

function timestampToMillis(ts: unknown): number | null {
  if (!ts) return null;
  if (typeof ts === "object" && ts && "toMillis" in ts) {
    const t = ts as { toMillis: () => number };
    return t.toMillis();
  }
  if (typeof ts === "object" && ts && "seconds" in ts) {
    const seconds = (ts as { seconds: unknown }).seconds;
    if (typeof seconds === "number") return seconds * 1000;
  }
  return null;
}

function parseGameStateDoc(
  data: Record<string, unknown> | undefined
): GameStateDoc {
  const startTimeRaw = data?.startTime;

  return {
    roundActive: Boolean(data?.roundActive),
    // Keep Firestore Timestamp for accurate comparisons.
    startTime:
      startTimeRaw && typeof startTimeRaw === "object"
        ? (startTimeRaw as Timestamp)
        : null,
    duration: typeof data?.duration === "number" ? data.duration : 0,
    globalEventActive: Boolean(data?.globalEventActive),
    finalized: Boolean(data?.finalized),
  };
}

async function resetRoundData() {
  const [teamsSnap, progressSnap] = await Promise.all([
    getDocs(collection(db, "teams")),
    getDocs(collection(db, "progress")),
  ]);

  // Batch writes in chunks to avoid exceeding Firestore limits.
  const MAX_BATCH_OPS = 450;

  let batch = writeBatch(db);
  let ops = 0;

  const commitIfNeeded = async () => {
    if (ops >= MAX_BATCH_OPS) {
      await batch.commit();
      batch = writeBatch(db);
      ops = 0;
    }
  };

  // Reset player progress.
  for (const docSnap of progressSnap.docs) {
    const teamId = docSnap.id;
    batch.set(
      doc(db, "progress", teamId),
      {
        teamId,
        completedLocks: [],
        currentLock: null,
        completedAt: null,
        collectedDigits: {},
        vaultUnlocked: false,
        finalCode: null,
      },
      { merge: true }
    );
    ops += 1;
    await commitIfNeeded();
  }

  // Reset scoring-related team fields.
  for (const docSnap of teamsSnap.docs) {
    const teamId = docSnap.id;
    batch.update(doc(db, "teams", teamId), {
      finalTime: null,
      rank: 0,
      warnings: 0,
      penaltyTime: 0,
    });
    ops += 1;
    await commitIfNeeded();
  }

  if (ops > 0) {
    await batch.commit();
  }
}

export async function startGame(durationMinutes: number) {
  await resetRoundData();
  await setDoc(
    GAME_STATE_REF,
    {
      roundActive: true,
      startTime: serverTimestamp(),
      duration: durationMinutes,
      globalEventActive: false,
      finalized: false,
    },
    { merge: true }
  );
}

export async function triggerChaosEvent() {
  // Enable the global chaos flag for a short, deterministic window.
  // Clients listening to `gameState.globalEventActive` can react immediately.
  await setDoc(
    GAME_STATE_REF,
    {
      globalEventActive: true,
    },
    { merge: true }
  );

  try {
    await new Promise<void>((resolve) =>
      setTimeout(() => resolve(), 5000)
    );
  } finally {
    await setDoc(
      GAME_STATE_REF,
      {
        globalEventActive: false,
      },
      { merge: true }
    );
  }
}

async function finalizeLeaderboard() {
  const gameSnap = await getDoc(GAME_STATE_REF);
  const gameData = gameSnap.data() as Record<string, unknown> | undefined;

  const durationMinutes = typeof gameData?.duration === "number" ? gameData.duration : 0;

  const startMillis = timestampToMillis(gameData?.startTime);
  if (startMillis === null) return;

  // Snapshot "now" for a deterministic finalization.
  const endMillis = Date.now();
  const elapsedSeconds = Math.max(0, Math.floor((endMillis - startMillis) / 1000));

  const [teamsSnap, progressSnap] = await Promise.all([
    getDocs(collection(db, "teams")),
    getDocs(collection(db, "progress")),
  ]);

  const progressByTeamId: Record<
    string,
    { completedLocks: string[]; completedAt: unknown }
  > = {};
  progressSnap.forEach((docSnap) => {
    const d = docSnap.data() as Record<string, unknown>;
    progressByTeamId[docSnap.id] = {
      completedLocks: Array.isArray(d.completedLocks) ? (d.completedLocks as string[]) : [],
      completedAt: d.completedAt ?? null,
    };
  });

  type TeamFinalizeRow = {
    teamId: string;
    name: string;
    penaltyTime: number;
    finalTime: number | null;
    completedLocksCount: number;
    rank: number;
  };

  const rows: TeamFinalizeRow[] = [];

  teamsSnap.forEach((docSnap) => {
    const d = docSnap.data() as Record<string, unknown>;
    const teamId = docSnap.id;
    const penaltyTime = typeof d.penaltyTime === "number" ? d.penaltyTime : 0;
    const name = typeof d.name === "string" ? d.name : "Unnamed team";

    const prog = progressByTeamId[teamId];
    const completedLocks = prog?.completedLocks ?? [];
    const hasAllMainLocks = MAIN_LOCK_IDS.every((id) =>
      completedLocks.includes(id)
    );
    const completedLocksCount = completedLocks.length;

    // Prefer the actual server timestamp for when the last lock was cleared.
    const completedAtMillis = timestampToMillis(prog?.completedAt);
    const baseSeconds = hasAllMainLocks
      ? completedAtMillis !== null
        ? Math.max(0, Math.floor((completedAtMillis - startMillis) / 1000))
        : elapsedSeconds
      : null;

    const finalTime = baseSeconds !== null ? baseSeconds + penaltyTime : null;

    rows.push({
      teamId,
      name,
      penaltyTime,
      finalTime,
      completedLocksCount,
      rank: 0,
    });
  });

  const completed = rows
    .filter((r) => r.finalTime !== null)
    .sort((a, b) => (a.finalTime as number) - (b.finalTime as number));

  const incomplete = rows
    .filter((r) => r.finalTime === null)
    .sort(
      (a, b) =>
        b.completedLocksCount - a.completedLocksCount ||
        a.teamId.localeCompare(b.teamId)
    );

  const orderedAll = [...completed, ...incomplete];

  // Assign ranks deterministically to every team.
  orderedAll.forEach((row, idx) => {
    row.rank = idx + 1;
  });

  await Promise.all(
    rows.map((row) => {
      const ref = doc(db, "teams", row.teamId);
      return updateDoc(ref, {
        finalTime: row.finalTime,
        rank: row.rank,
      });
    })
  );
}

export async function endGame() {
  const shouldFinalize = await runTransaction(db, async (tx) => {
    const snap = await tx.get(GAME_STATE_REF);
    const data = snap.data() as Record<string, unknown> | undefined;
    const finalized = Boolean(data?.finalized);
    const roundActive = Boolean(data?.roundActive);

    if (!snap.exists()) return false;
    if (finalized) return false;
    // If someone already set `roundActive=false`, don't recalculate.
    if (!roundActive) return false;

    // Atomically "claim" finalization so only one client does leaderboard calc.
    // Even if roundActive is already false, we still finalize exactly once.
    tx.update(GAME_STATE_REF, {
      roundActive: false,
      globalEventActive: false,
      finalized: true,
    });

    return true;
  });

  if (!shouldFinalize) return;
  await finalizeLeaderboard();
}

export function listenGameState(
  callback: (gameState: GameStateDoc) => void
) {
  return onSnapshot(GAME_STATE_REF, (snap) => {
    const data = snap.data() as Record<string, unknown> | undefined;
    callback(parseGameStateDoc(data));
  });
}

export async function getGameStateSnapshot(): Promise<GameStateDoc> {
  const snap = await getDoc(GAME_STATE_REF);
  const data = snap.data() as Record<string, unknown> | undefined;
  return parseGameStateDoc(data);
}

export function getRemainingTime(gameState: GameStateDoc): number {
  if (!gameState.roundActive) return 0;
  const startMillis = timestampToMillis(gameState.startTime);
  if (startMillis === null) return 0;

  const durationSeconds = gameState.duration * 60;
  const elapsedSeconds = Math.floor((Date.now() - startMillis) / 1000);
  const remaining = durationSeconds - elapsedSeconds;
  return Math.max(0, remaining);
}

