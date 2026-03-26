"use client";

import { useEffect, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useGameState } from "@/hooks/useGameState";
import { useRef } from "react";

export type LeaderboardTeam = {
  id: string;
  name: string;
  role?: string;
  warnings?: number;
  penaltyTime?: number;
  finalTime: number | null;
  rank: number;
};

function toNumber(value: unknown): number | null {
  if (typeof value === "number" && !Number.isNaN(value)) return value;
  if (value && typeof value === "object" && "seconds" in value) {
    const s = (value as { seconds: unknown }).seconds;
    if (typeof s === "number" && !Number.isNaN(s)) return s;
  }
  return null;
}

function parseTeamDoc(id: string, data: Record<string, unknown>): Omit<LeaderboardTeam, "rank"> {
  const name =
    typeof data.name === "string" && data.name.trim() !== ""
      ? data.name
      : "Unnamed team";
  return {
    id,
    name,
    role: typeof data.role === "string" ? data.role : undefined,
    warnings: typeof data.warnings === "number" ? data.warnings : undefined,
    penaltyTime: typeof data.penaltyTime === "number" ? data.penaltyTime : undefined,
    finalTime: toNumber(data.finalTime),
  };
}

export function useLeaderboard() {
  const { isActive } = useGameState();
  const isActiveRef = useRef(isActive);
  const teamsRowsRef = useRef<
    Array<Omit<LeaderboardTeam, "rank"> & { storedRank?: unknown }>
  >([]);
  const progressCountsRef = useRef<Record<string, number>>({});

  useEffect(() => {
    isActiveRef.current = isActive;
  }, [isActive]);

  const [teams, setTeams] = useState<LeaderboardTeam[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const recompute = () => {
    const rows = teamsRowsRef.current;
    const parseStoredRank = (stored: unknown): number | null => {
      if (
        typeof stored === "number" &&
        Number.isFinite(stored) &&
        stored > 0
      ) {
        return stored;
      }
      return null;
    };

    const ordered = [...rows].sort((a, b) => {
      const aDone = a.finalTime !== null;
      const bDone = b.finalTime !== null;

      if (aDone && bDone) return (a.finalTime as number) - (b.finalTime as number);
      if (aDone && !bDone) return -1;
      if (!aDone && bDone) return 1;

      // Both incomplete: after completed teams, rank by completedLocks (desc).
      const ac = progressCountsRef.current[a.id] ?? 0;
      const bc = progressCountsRef.current[b.id] ?? 0;
      if (ac !== bc) return bc - ac;
      return a.name.localeCompare(b.name);
    });

    const ranked: LeaderboardTeam[] = ordered.map((t, index) => {
      const storedRank = parseStoredRank(t.storedRank);
      return {
        ...t,
        rank: isActiveRef.current ? index + 1 : storedRank ?? index + 1,
      };
    });

    setTeams(ranked);
  };

  useEffect(() => {
    const unsubTeams = onSnapshot(collection(db, "teams"), (snapshot) => {
      setError(null);

      const rows: Array<
        Omit<LeaderboardTeam, "rank"> & { storedRank?: unknown }
      > = [];

      snapshot.forEach((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        rows.push({
          ...parseTeamDoc(docSnap.id, d),
          storedRank: d.rank,
        });
      });

      teamsRowsRef.current = rows;
      recompute();
      setLoading(false);
    });

    return () => unsubTeams();
  }, []);

  useEffect(() => {
    const unsubProgress = onSnapshot(
      collection(db, "progress"),
      (snapshot) => {
        const counts: Record<string, number> = {};
        snapshot.forEach((docSnap) => {
          const d = docSnap.data() as Record<string, unknown>;
          const completedLocks = Array.isArray(d.completedLocks)
            ? (d.completedLocks as string[])
            : [];
          counts[docSnap.id] = completedLocks.length;
        });

        progressCountsRef.current = counts;
        recompute();
      },
      (err) => {
        console.error("progress listener:", err);
      }
    );

    return () => unsubProgress();
  }, []);

  useEffect(() => {
    // When switching between active/inactive, we need to recompute ranks mode.
    if (!loading) recompute();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive]);

  return { teams, loading, error };
}
