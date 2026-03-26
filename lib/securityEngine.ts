import {
  collection,
  doc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  type Transaction,
  updateDoc,
  where,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

export type SubQuest = {
  id: string;
  type: "subquest";
  title: string;
  description: string;
  answer: string;
};

let timer: ReturnType<typeof setTimeout> | null = null;

function getRandomDelayMs() {
  const min = 2 * 60 * 1000;
  const max = 5 * 60 * 1000;
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export async function getRandomSubQuest(): Promise<SubQuest | null> {
  const q = query(collection(db, "questions"), where("type", "==", "subquest"));
  const snapshot = await getDocs(q);
  if (snapshot.empty) return null;

  const quests = snapshot.docs.map((docSnap) => {
    const data = docSnap.data() as Record<string, unknown>;
    return {
      id: docSnap.id,
      type: "subquest" as const,
      title: typeof data.title === "string" ? data.title : "Untitled",
      description: typeof data.description === "string" ? data.description : "",
      answer: typeof data.answer === "string" ? data.answer : "",
    };
  });

  const idx = Math.floor(Math.random() * quests.length);
  return quests[idx];
}

export function startSecurityTimer(callback: () => void) {
  stopSecurityTimer();

  const schedule = () => {
    timer = setTimeout(() => {
      callback();
      schedule();
    }, getRandomDelayMs());
  };

  schedule();
}

export function stopSecurityTimer() {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
}

export async function addWarning(teamId: string) {
  const teamRef = doc(db, "teams", teamId);
  const gameRef = doc(db, "gameState", "main");

  await runTransaction(db, async (tx: Transaction) => {
    const snap = await tx.get(teamRef);
    const d = snap.data() as Record<string, unknown> | undefined;

    const gameSnap = await tx.get(gameRef);
    const gameData = gameSnap.data() as Record<string, unknown> | undefined;
    const roundActive = Boolean(gameData?.roundActive);

    const warnings = typeof d?.warnings === "number" ? d.warnings : 0;
    const penaltyTime =
      typeof d?.penaltyTime === "number" ? d.penaltyTime : 0;
    const finalTime = typeof d?.finalTime === "number" ? d.finalTime : null;

    const newWarnings = warnings + 1;
    const newPenaltyTime = penaltyTime + 15;

    const update: Record<string, unknown> = {
      warnings: newWarnings,
      penaltyTime: newPenaltyTime,
    };

    if (finalTime !== null) {
      if (roundActive) {
        update.finalTime = finalTime + 15;
      }
    }

    tx.update(teamRef, update);
  });
}

export async function triggerSecurityForAllActiveTeams() {
  await setDoc(
    doc(db, "securityControl", "global"),
    {
      nonce: Date.now(),
      triggeredAt: serverTimestamp(),
    },
    { merge: true }
  );
}
