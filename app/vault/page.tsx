"use client";

import { useEffect } from "react";
import { LockInterface } from "@/components/LockInterface";
import { FinalVault } from "@/components/FinalVault";
import { useAuth } from "@/hooks/useAuth";
import { useProgress } from "@/hooks/useProgress";
import { initAntiCheat } from "@/lib/antiCheat";
import { useGameState } from "@/hooks/useGameState";

const MAIN_LOCK_IDS = ["algorithm-gate", "neural-grid", "crypto-vault"] as const;

export default function VaultPage() {
  const { user, loading } = useAuth();
  const { isActive, hasStarted } = useGameState();
  const { progress, loading: progressLoading } = useProgress(user?.uid ?? null);

  useEffect(() => {
    if (!user) return;
    if (!isActive) return;
    return initAntiCheat(user.uid);
  }, [user, isActive]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#050507] flex items-center justify-center text-gray-400 text-sm font-['JetBrains_Mono']">
        Loading…
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#050507] flex items-center justify-center text-gray-400 text-sm font-['JetBrains_Mono'] px-6 text-center">
        Sign in to access the vault.
      </div>
    );
  }

  if (!isActive) {
    return (
      <div className="min-h-screen bg-[#050507] flex items-center justify-center text-gray-400 text-sm font-['JetBrains_Mono'] px-6 text-center">
        {!hasStarted ? "Waiting for admin to start" : "Round ended. Lock access disabled."}
      </div>
    );
  }

  if (progressLoading || !progress) {
    return (
      <div className="min-h-screen bg-[#050507] flex items-center justify-center text-gray-400 text-sm font-['JetBrains_Mono']">
        Loading…
      </div>
    );
  }

  const hasAllMainLocks = MAIN_LOCK_IDS.every((id) =>
    progress.completedLocks.includes(id)
  );

  return (
    <>
      {hasAllMainLocks ? (
        <FinalVault teamId={user.uid} />
      ) : (
        <LockInterface
          teamId={user.uid}
          teamName={user.displayName ?? user.email ?? "Team"}
        />
      )}
    </>
  );
}
