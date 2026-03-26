"use client";

import { useEffect, useRef, useState } from "react";
import { useLeaderboard } from "@/hooks/useLeaderboard";
import { useGameState } from "@/hooks/useGameState";

function formatTime(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

export function Leaderboard() {
  const { teams, loading, error } = useLeaderboard();
  const { isActive } = useGameState();
  const prevRanksRef = useRef<Record<string, number>>({});
  const initializedRef = useRef(false);
  const [changedTeamIds, setChangedTeamIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!isActive) {
      setChangedTeamIds(new Set());
      prevRanksRef.current = {};
      initializedRef.current = false;
      return;
    }

    const currentRanks: Record<string, number> = {};
    teams.forEach((t) => {
      currentRanks[t.id] = t.rank;
    });

    if (!initializedRef.current) {
      prevRanksRef.current = currentRanks;
      initializedRef.current = true;
      return;
    }

    const changed = new Set<string>();
    teams.forEach((t) => {
      const prev = prevRanksRef.current[t.id];
      if (typeof prev === "number" && prev !== t.rank) changed.add(t.id);
    });

    setChangedTeamIds(changed);
    prevRanksRef.current = currentRanks;
  }, [teams, isActive]);

  const completedCount = teams.filter((t) => t.finalTime !== null).length;

  return (
    <div className="backdrop-blur-xl bg-[rgba(15,15,20,0.6)] border border-red-600/30 rounded-xl p-6 h-fit sticky top-6">
      <div className="flex items-center gap-2 mb-6">
        <span className="text-2xl" aria-hidden>
          🏆
        </span>
        <h2 className="text-xl font-['Orbitron'] text-white">LEADERBOARD</h2>
      </div>

      {error ? (
        <div className="text-center py-8 text-red-400 text-sm font-['JetBrains_Mono']">
          {error}
        </div>
      ) : loading ? (
        <div className="text-center py-8 text-gray-400 text-sm font-['JetBrains_Mono']">
          Loading teams…
        </div>
      ) : teams.length === 0 ? (
        <div className="text-center py-8 text-gray-500 text-sm">
          No teams in the vault yet.
        </div>
      ) : (
        <div className="space-y-3">
          {teams.map((team) => (
            <div
              key={team.id}
              className={`bg-[rgba(15,15,20,0.8)] border border-red-600/20 rounded-lg p-4 hover:border-red-600/40 transition-all duration-300 ${
                changedTeamIds.has(team.id) ? "ring-2 ring-yellow-500/60" : ""
              }`}
            >
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`flex shrink-0 items-center justify-center w-8 h-8 rounded-full font-['Orbitron'] text-sm ${
                      team.rank === 1
                        ? "bg-yellow-600 text-white"
                        : team.rank === 2
                          ? "bg-gray-400 text-white"
                          : team.rank === 3
                            ? "bg-orange-600 text-white"
                            : "bg-[rgba(220,38,38,0.2)] text-red-500"
                    }`}
                  >
                    {team.rank}
                  </div>
                  <div className="min-w-0">
                    <div className="text-white font-medium truncate">{team.name}</div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-gray-400 text-xs">Final time</div>
                  <div className="text-white font-['JetBrains_Mono'] text-sm">
                    {team.finalTime !== null ? formatTime(team.finalTime) : "—"}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && !error && (
        <div className="mt-6 pt-4 border-t border-red-600/30">
          <div className="text-xs text-gray-500 text-center font-['JetBrains_Mono']">
            LIVE UPDATES • {completedCount} WITH TIME • {teams.length} TEAMS
          </div>
        </div>
      )}
    </div>
  );
}
