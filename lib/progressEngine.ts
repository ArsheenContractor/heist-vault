import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import type { DocumentSnapshot, Unsubscribe } from "firebase/firestore";
import { db } from "@/lib/firebase";

const MAIN_LOCK_IDS = ["algorithm-gate", "neural-grid", "crypto-vault"];
const GAME_STATE_REF = doc(db, "gameState", "main");

export type Progress = {
  teamId: string;
  completedLocks: string[];
  currentLock: string | null;
  collectedDigits: Record<string, string>;
  vaultUnlocked: boolean;
  finalCode: string | null;
};

function progressRef(teamId: string) {
  return doc(db, "progress", teamId);
}

function snapshotToProgress(teamId: string, snap: DocumentSnapshot): Progress {
  if (!snap.exists()) {
    return {
      teamId,
      completedLocks: [],
      currentLock: null,
      collectedDigits: {},
      vaultUnlocked: false,
      finalCode: null,
    };
  }
  const d = snap.data() as Record<string, unknown>;
  return {
    teamId: typeof d.teamId === "string" ? d.teamId : teamId,
    completedLocks: Array.isArray(d.completedLocks)
      ? (d.completedLocks as string[])
      : [],
    currentLock:
      d.currentLock === null || typeof d.currentLock === "string"
        ? (d.currentLock as string | null)
        : null,
    collectedDigits:
      d.collectedDigits && typeof d.collectedDigits === "object"
        ? (d.collectedDigits as Record<string, string>)
        : {},
    vaultUnlocked: Boolean(d.vaultUnlocked),
    finalCode: d.finalCode === null || typeof d.finalCode === "string" ? (d.finalCode as string | null) : null,
  };
}

export async function getProgress(teamId: string): Promise<Progress | null> {
  const snap = await getDoc(progressRef(teamId));
  if (!snap.exists()) return null;
  return snapshotToProgress(teamId, snap);
}

export async function createProgressIfNotExists(teamId: string): Promise<void> {
  const ref = progressRef(teamId);
  const snap = await getDoc(ref);
  if (snap.exists()) return;
  await setDoc(ref, {
    teamId,
    completedLocks: [],
    currentLock: null,
    collectedDigits: {},
    vaultUnlocked: false,
    finalCode: null,
  });
}

export async function setCurrentLock(
  teamId: string,
  lockId: string | null
): Promise<void> {
  await updateDoc(progressRef(teamId), { currentLock: lockId });
}

type MainLockQuestionType = "coding" | "logic" | "cipher";
const LOCK_ID_TO_QUESTION_TYPE: Record<string, MainLockQuestionType> = {
  "algorithm-gate": "coding",
  "neural-grid": "logic",
  "crypto-vault": "cipher",
};

async function getDigitOutputForLock(lockId: string): Promise<string | null> {
  // Preferred: a doc whose id matches the lockId.
  const directSnap = await getDoc(doc(db, "questions", lockId));
  if (directSnap.exists()) {
    const d = directSnap.data() as Record<string, unknown>;
    const digitOutput = d.digitOutput;
    if (typeof digitOutput === "string" && digitOutput.length > 0) return digitOutput;
    if (typeof digitOutput === "number" && Number.isFinite(digitOutput)) return String(digitOutput);
  }

  // Fallback: deterministic first question by the lock's question type (matches the UI behavior).
  const qt = LOCK_ID_TO_QUESTION_TYPE[lockId];
  if (!qt) return null;

  const q = query(collection(db, "questions"), where("type", "==", qt));
  const snapshot = await getDocs(q);
  if (snapshot.empty) return null;

  const rows = snapshot.docs
    .map((docSnap) => {
      const data = docSnap.data() as Record<string, unknown>;
      const digitOutput = data.digitOutput;
      return {
        id: docSnap.id,
        digitOutput,
      };
    })
    .sort((a, b) => a.id.localeCompare(b.id));

  const raw = rows[0]?.digitOutput;
  if (typeof raw === "string" && raw.length > 0) return raw;
  if (typeof raw === "number" && Number.isFinite(raw)) return String(raw);
  return null;
}

export async function completeLock(
  teamId: string,
  lockId: string
): Promise<void> {
  const digitOutput = await getDigitOutputForLock(lockId);

  await runTransaction(db, async (tx) => {
    const ref = progressRef(teamId);
    const teamRef = doc(db, "teams", teamId);
    const gameRef = GAME_STATE_REF;
    const snap = await tx.get(ref);

    const d = snap.data() as Record<string, unknown> | undefined;
    const completedLocks = Array.isArray(d?.completedLocks)
      ? (d?.completedLocks as string[])
      : [];
    const collectedDigits =
      d?.collectedDigits && typeof d.collectedDigits === "object"
        ? (d.collectedDigits as Record<string, string>)
        : {};

    // Prevent late submissions after the admin ends the game.
    const gameSnap = await tx.get(gameRef);
    const gameData = gameSnap.data() as Record<string, unknown> | undefined;
    const roundActive = Boolean(gameData?.roundActive);
    if (!roundActive) {
      return;
    }

    const next = new Set<string>(completedLocks);
    next.add(lockId);

    const completedLocksArr = Array.from(next);
    const hasAllMainLocks = MAIN_LOCK_IDS.every((id) =>
      completedLocksArr.includes(id)
    );

    const update: Record<string, unknown> = {
      completedLocks: completedLocksArr,
      currentLock: null,
    };

    if (digitOutput) {
      update.collectedDigits = {
        ...collectedDigits,
        [lockId]: digitOutput,
      };
    }

    const hasCompletedAt = d?.completedAt != null;
    const willSetCompletedAt = hasAllMainLocks && !hasCompletedAt;
    if (willSetCompletedAt) {
      update.completedAt = serverTimestamp();
    }

    // If the whole round is active and this is the first time the team
    // completes all main locks, set teams.finalTime immediately.
    // This makes the live leaderboard fair using finalTime for completed teams.
    if (willSetCompletedAt) {
      const teamSnap = await tx.get(teamRef);
      const teamData = teamSnap.data() as Record<string, unknown> | undefined;
      const penaltyTime =
        teamData && typeof teamData.penaltyTime === "number"
          ? teamData.penaltyTime
          : 0;

      const gameSnap = await tx.get(gameRef);
      const gameData = gameSnap.data() as Record<string, unknown> | undefined;
      const roundActive = Boolean(gameData?.roundActive);

      const startTimeRaw = gameData?.startTime;
      const startMillis =
        startTimeRaw && typeof startTimeRaw === "object"
          ? // firestore Timestamp or Timestamp-like
            "toMillis" in (startTimeRaw as Record<string, unknown>)
            ? (startTimeRaw as { toMillis: () => number }).toMillis()
            : null
          : null;

      if (roundActive && typeof startMillis === "number") {
        const elapsedSeconds = Math.max(
          0,
          Math.floor((Date.now() - startMillis) / 1000)
        );
        tx.update(teamRef, {
          finalTime: elapsedSeconds + penaltyTime,
        });
      }
    }

    if (!snap.exists()) {
      tx.set(ref, {
        teamId,
        ...update,
      });
      return;
    }

    tx.update(ref, update);
  });
}

export function listenProgress(
  teamId: string,
  callback: (progress: Progress) => void
): Unsubscribe {
  return onSnapshot(progressRef(teamId), (snap) => {
    callback(snapshotToProgress(teamId, snap));
  });
}

export async function getFinalCode(teamId: string): Promise<string> {
  const snap = await getDoc(progressRef(teamId));
  if (!snap.exists()) return "";
  const d = snap.data() as Record<string, unknown>;
  const collectedDigits =
    d.collectedDigits && typeof d.collectedDigits === "object"
      ? (d.collectedDigits as Record<string, string>)
      : {};

  const algorithm = collectedDigits["algorithm-gate"] ?? "";
  const neural = collectedDigits["neural-grid"] ?? "";
  const crypto = collectedDigits["crypto-vault"] ?? "";

  const code = `${algorithm}${neural}${crypto}`;
  return code.length === 4 ? code : "";
}

export async function unlockVault(
  teamId: string,
  enteredCode: string
): Promise<boolean> {
  const generated = await getFinalCode(teamId);
  if (!generated) return false;
  if (enteredCode !== generated) return false;

  await runTransaction(db, async (tx) => {
    const ref = progressRef(teamId);
    const snap = await tx.get(ref);
    if (!snap.exists()) {
      tx.set(ref, {
        teamId,
        completedLocks: [],
        currentLock: null,
        collectedDigits: {},
        vaultUnlocked: true,
        finalCode: generated,
      });
      return;
    }

    tx.update(ref, {
      vaultUnlocked: true,
      finalCode: generated,
    });
  });

  return true;
}
