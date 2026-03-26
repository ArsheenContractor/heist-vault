"use client";

import { Leaderboard } from "@/components/Leaderboard";
import { useGameState } from "@/hooks/useGameState";

export default function DashboardPage() {
  const { isActive, hasStarted } = useGameState();

  if (!isActive && !hasStarted) {
    return (
      <div className="min-h-screen bg-black p-6 md:p-10 flex items-center justify-center">
        <div className="text-center text-gray-400 font-['JetBrains_Mono']">
          Waiting for admin to start
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black p-6 md:p-10">
      <div className="max-w-lg mx-auto">
        <h1 className="text-2xl font-bold text-white mb-6 font-['Orbitron']">
          Dashboard
        </h1>
        <Leaderboard />
      </div>
    </div>
  );
}
