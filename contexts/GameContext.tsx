"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";

export type TeamProgressRow = {
  teamId: string;
  displayName: string;
  email: string;
  completionTime: number | null;
  completedLocks: string[];
  currentLock: string | null;
  warnings: number;
  penaltyTime: number;
};

type GameContextValue = {
  teamProgress: Record<string, TeamProgressRow>;
};

const GameContext = createContext<GameContextValue>({ teamProgress: {} });

function mergeRecords(
  teamsRaw: Record<string, Record<string, unknown>>,
  progressRaw: Record<
    string,
    { completedLocks: string[]; currentLock: string | null }
  >
): Record<string, TeamProgressRow> {
  const ids = new Set([...Object.keys(teamsRaw), ...Object.keys(progressRaw)]);
  const out: Record<string, TeamProgressRow> = {};

  for (const id of ids) {
    const t = teamsRaw[id] ?? {};
    const p = progressRaw[id];
    const fromTeamLocks = Array.isArray(t.completedLocks)
      ? (t.completedLocks as string[])
      : [];
    const fromTeamCurrent =
      t.currentLock === null || typeof t.currentLock === "string"
        ? (t.currentLock as string | null)
        : null;

    out[id] = {
      teamId: id,
      displayName:
        typeof t.name === "string"
          ? t.name
          : typeof t.displayName === "string"
            ? t.displayName
            : "Team",
      email: typeof t.email === "string" ? t.email : "",
      completionTime:
        typeof t.finalTime === "number"
          ? t.finalTime
          : typeof t.completionTime === "number"
            ? t.completionTime
            : null,
      completedLocks: p ? p.completedLocks : fromTeamLocks,
      currentLock: p ? p.currentLock : fromTeamCurrent,
      warnings: typeof t.warnings === "number" ? t.warnings : 0,
      penaltyTime: typeof t.penaltyTime === "number" ? t.penaltyTime : 0,
    };
  }

  return out;
}

export function GameProvider({ children }: { children: ReactNode }) {
  const [teamProgress, setTeamProgress] = useState<
    Record<string, TeamProgressRow>
  >({});

  useEffect(() => {
    const state = {
      teams: {} as Record<string, Record<string, unknown>>,
      progress: {} as Record<
        string,
        { completedLocks: string[]; currentLock: string | null }
      >,
    };

    const flush = () => {
      setTeamProgress(mergeRecords(state.teams, state.progress));
    };

    const unsubTeams = onSnapshot(collection(db, "teams"), (snap) => {
      state.teams = {};
      snap.forEach((docSnap) => {
        state.teams[docSnap.id] = docSnap.data() as Record<string, unknown>;
      });
      flush();
    });

    const unsubProgress = onSnapshot(collection(db, "progress"), (snap) => {
      state.progress = {};
      snap.forEach((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        state.progress[docSnap.id] = {
          completedLocks: Array.isArray(d.completedLocks)
            ? (d.completedLocks as string[])
            : [],
          currentLock:
            d.currentLock === null || typeof d.currentLock === "string"
              ? (d.currentLock as string | null)
              : null,
        };
      });
      flush();
    });

    return () => {
      unsubTeams();
      unsubProgress();
    };
  }, []);

  return (
    <GameContext.Provider value={{ teamProgress }}>{children}</GameContext.Provider>
  );
}

export function useGame() {
  return useContext(GameContext);
}
