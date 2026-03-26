import {
  doc,
  onSnapshot,
  runTransaction,
  type Transaction,
  updateDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { logActivity } from "@/lib/activityLogger";

const WARNING_COOLDOWN_MS = 5 * 1000;
const lastWarningTimeByTeamId: Record<string, number> = {};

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

  await logActivity(teamId, "warning", "Tab switch detected");
  await logActivity(teamId, "event", "Warning added (+15s penalty)");
}

export function initAntiCheat(teamId: string) {
  const onVisibilityChange = () => {
    if (document.visibilityState === "hidden") {
      const now = Date.now();
      const lastWarningTime = lastWarningTimeByTeamId[teamId] ?? 0;

      // Prevent rapid warning spam when the tab is switched repeatedly.
      if (now - lastWarningTime < WARNING_COOLDOWN_MS) return;

      lastWarningTimeByTeamId[teamId] = now;
      void addWarning(teamId);
    }
  };

  document.addEventListener("visibilitychange", onVisibilityChange);
  return () => {
    document.removeEventListener("visibilitychange", onVisibilityChange);
  };
}

export function listenWarnings(
  teamId: string,
  callback: (data: { warnings: number; penaltyTime: number }) => void
) {
  return onSnapshot(doc(db, "teams", teamId), (snap) => {
    const d = snap.data() as { warnings?: number; penaltyTime?: number } | undefined;
    callback({
      warnings: d?.warnings ?? 0,
      penaltyTime: d?.penaltyTime ?? 0,
    });
  });
}
