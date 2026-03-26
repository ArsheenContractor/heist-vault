import { useEffect, useState } from "react";
import {
  collection,
  doc,
  onSnapshot,
  runTransaction,
  type Transaction,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Button } from "@/components/ui/button";
import { Users, MinusCircle, RefreshCw } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { toast } from "sonner";
import { logActivity } from "@/lib/activityLogger";

type FilterType = "all" | "active" | "high-warnings" | "completed";

type TeamRow = {
  teamId: string;
  name: string;
  warnings: number;
  penaltyTime: number;
  finalTime: number | null;
};

export function LiveTeamMonitoring() {
  const [teams, setTeams] = useState<TeamRow[]>([]);
  const [filter, setFilter] = useState<FilterType>("all");

  useEffect(() => {
    const unsub = onSnapshot(collection(db, "teams"), (snapshot) => {
      const rows = snapshot.docs.map((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        return {
          teamId: docSnap.id,
          name:
            typeof d.name === "string" && d.name.trim() !== ""
              ? d.name
              : "Unnamed team",
          warnings: typeof d.warnings === "number" ? d.warnings : 0,
          penaltyTime: typeof d.penaltyTime === "number" ? d.penaltyTime : 0,
          finalTime: typeof d.finalTime === "number" ? d.finalTime : null,
        } as TeamRow;
      });
      setTeams(rows);
    });

    return () => unsub();
  }, []);

  const filteredTeams = teams.filter((team) => {
    if (filter === "active") {
      return team.finalTime === null;
    }
    if (filter === "high-warnings") {
      return (team.warnings || 0) >= 2;
    }
    if (filter === "completed") {
      return team.finalTime !== null;
    }
    return true;
  });

  const handleRemoveWarning = async (teamId: string) => {
    try {
      const team = teams.find((t) => t.teamId === teamId);
      if (!team) return;
      const newWarningsForLog = Math.max(0, team.warnings - 1);
      const newPenaltyTimeForLog = Math.max(0, team.penaltyTime - 15);
      const teamRef = doc(db, "teams", teamId);
      const gameRef = doc(db, "gameState", "main");

      await runTransaction(db, async (tx: Transaction) => {
        const snap = await tx.get(teamRef);
        const d = snap.data() as Record<string, unknown> | undefined;
        const gameSnap = await tx.get(gameRef);
        const gameData = gameSnap.data() as Record<string, unknown> | undefined;
        const roundActive = Boolean(gameData?.roundActive);

        const warnings =
          typeof d?.warnings === "number" ? d.warnings : team.warnings;
        const penaltyTime =
          typeof d?.penaltyTime === "number"
            ? d.penaltyTime
            : team.penaltyTime;
        const finalTime =
          typeof d?.finalTime === "number" ? d.finalTime : null;

        const newWarnings = Math.max(0, warnings - 1);
        const newPenaltyTime = Math.max(0, penaltyTime - 15);
        const deltaPenalty = newPenaltyTime - penaltyTime;

        const update: Record<string, unknown> = {
          warnings: newWarnings,
          penaltyTime: newPenaltyTime,
        };

        if (finalTime !== null && roundActive) {
          update.finalTime = finalTime + deltaPenalty;
        }

        tx.update(teamRef, update);
      });

      await logActivity(
        teamId,
        "admin",
        `Admin removed warning (warnings=${newWarningsForLog}, penaltyTime=${newPenaltyTimeForLog})`
      );
      toast.success("Warning removed");
    } catch (error) {
      console.error("Error removing warning:", error);
      toast.error("Failed to remove warning");
    }
  };

  const handleResetPenalty = async (teamId: string) => {
    try {
      const teamRef = doc(db, "teams", teamId);
      const gameRef = doc(db, "gameState", "main");
      await runTransaction(db, async (tx: Transaction) => {
        const snap = await tx.get(teamRef);
        const d = snap.data() as Record<string, unknown> | undefined;
        const gameSnap = await tx.get(gameRef);
        const gameData = gameSnap.data() as Record<string, unknown> | undefined;
        const roundActive = Boolean(gameData?.roundActive);

        const penaltyTime =
          typeof d?.penaltyTime === "number" ? d.penaltyTime : 0;
        const finalTime =
          typeof d?.finalTime === "number" ? d.finalTime : null;

        const newPenaltyTime = 0;
        const deltaPenalty = newPenaltyTime - penaltyTime;

        const update: Record<string, unknown> = { penaltyTime: newPenaltyTime };
        if (finalTime !== null && roundActive) {
          update.finalTime = finalTime + deltaPenalty;
        }

        tx.update(teamRef, update);
      });

      await logActivity(teamId, "admin", "Admin reset penalty to 0");
      toast.success("Penalty reset");
    } catch (error) {
      console.error("Error resetting penalty:", error);
      toast.error("Failed to reset penalty");
    }
  };

  const getStatus = (team: TeamRow) => {
    if (team.finalTime !== null) return { text: "Completed", color: "text-green-500" };
    if (team.warnings >= 3) return { text: "Flagged", color: "text-yellow-500" };
    return { text: "Active", color: "text-blue-500" };
  };

  return (
    <div className="backdrop-blur-xl bg-[rgba(15,15,20,0.6)] border border-red-600/30 rounded-xl p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Users className="w-5 h-5 text-red-600" />
          <h2 className="text-xl font-['Orbitron'] text-white">Live Teams</h2>
          <span className="text-sm text-gray-500">({filteredTeams.length})</span>
        </div>

        {/* Filters */}
        <div className="flex gap-2">
          {(["all", "active", "high-warnings", "completed"] as FilterType[]).map((f) => (
            <Button
              key={f}
              onClick={() => setFilter(f)}
              variant={filter === f ? "default" : "ghost"}
              size="sm"
              className={
                filter === f
                  ? "bg-red-600 hover:bg-red-700 text-white"
                  : "text-gray-400 hover:text-white"
              }
            >
              {f === "all" && "All"}
              {f === "active" && "Active"}
              {f === "high-warnings" && "High Warnings"}
              {f === "completed" && "Completed"}
            </Button>
          ))}
        </div>
      </div>

      <div className="space-y-3 max-h-[600px] overflow-y-auto pr-2 custom-scrollbar">
        <AnimatePresence>
          {filteredTeams.map((team) => {
            const status = getStatus(team);
            return (
              <motion.div
                key={team.teamId}
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="bg-[rgba(15,15,20,0.8)] border border-red-600/20 rounded-lg p-4"
              >
                <div className="flex items-start justify-between gap-4 mb-3">
                  <div className="flex-1 min-w-0">
                    <h3 className="text-white font-['Orbitron'] font-medium mb-1">
                      {team.name}
                    </h3>
                  </div>
                  <span className={`text-sm font-['JetBrains_Mono'] ${status.color} flex-shrink-0`}>
                    {status.text}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3 mb-3 text-sm">
                  <div>
                    <div className="text-gray-500 text-xs mb-1">Completed</div>
                    <div className="text-white font-['JetBrains_Mono']">
                      {team.finalTime !== null ? "Yes" : "No"}
                    </div>
                  </div>
                  <div>
                    <div className="text-gray-500 text-xs mb-1">Warnings</div>
                    <div className="text-yellow-500 font-['JetBrains_Mono']">
                      {team.warnings}
                    </div>
                  </div>
                  <div>
                    <div className="text-gray-500 text-xs mb-1">Final Time</div>
                    <div className="text-white font-['JetBrains_Mono']">
                      {team.finalTime ?? "-"}
                    </div>
                  </div>
                </div>

                <div className="mb-3">
                  <div className="text-gray-500 text-xs mb-1">Penalty Time</div>
                  <div className="text-red-500 font-['JetBrains_Mono'] text-sm">
                    +{team.penaltyTime}s
                  </div>
                </div>

                {/* Quick Actions */}
                <div className="grid grid-cols-2 gap-2 pt-3 border-t border-red-600/20">
                  <Button
                    onClick={() => handleRemoveWarning(team.teamId)}
                    variant="ghost"
                    size="sm"
                    disabled={team.warnings === 0}
                    className="text-xs text-yellow-500 hover:text-yellow-400 disabled:opacity-30"
                  >
                    <MinusCircle className="w-3 h-3 mr-1" />
                    Remove Warning
                  </Button>
                  <Button
                    onClick={() => handleResetPenalty(team.teamId)}
                    variant="ghost"
                    size="sm"
                    disabled={team.penaltyTime === 0}
                    className="text-xs text-blue-500 hover:text-blue-400 disabled:opacity-30"
                  >
                    <RefreshCw className="w-3 h-3 mr-1" />
                    Reset Penalty
                  </Button>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>

        {filteredTeams.length === 0 && (
          <div className="text-center text-gray-500 py-8">
            <Users className="w-12 h-12 mx-auto mb-2 opacity-20" />
            <p className="text-sm">No teams found</p>
          </div>
        )}
      </div>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: rgba(15, 15, 20, 0.5);
          border-radius: 3px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(220, 38, 38, 0.3);
          border-radius: 3px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(220, 38, 38, 0.5);
        }
      `}</style>
    </div>
  );
}
