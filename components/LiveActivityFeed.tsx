import { useEffect, useState } from "react";
import { collection, onSnapshot, query, orderBy, limit } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { ActivityLog } from "@/types/questions";
import { motion, AnimatePresence } from "motion/react";
import { Activity, CheckCircle2, AlertTriangle, Info, XCircle } from "lucide-react";

function formatTimestamp(ts: unknown) {
  if (!ts) return "";
  if (typeof ts === "string") return new Date(ts).toLocaleString();
  if (typeof ts === "number") return new Date(ts).toLocaleString();

  if (typeof ts === "object" && ts) {
    const anyTs = ts as Record<string, unknown>;
    if ("toDate" in anyTs && typeof (anyTs as { toDate: () => Date }).toDate === "function") {
      return (anyTs as { toDate: () => Date }).toDate().toLocaleTimeString();
    }
    if (
      "toMillis" in anyTs &&
      typeof (anyTs as { toMillis: () => number }).toMillis === "function"
    ) {
      return new Date((anyTs as { toMillis: () => number }).toMillis()).toLocaleTimeString();
    }
  }

  return "";
}

export function LiveActivityFeed() {
  const [activities, setActivities] = useState<ActivityLog[]>([]);

  useEffect(() => {
    const q = query(
      collection(db, "activityLogs"),
      orderBy("timestamp", "desc"),
      limit(50),
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const activitiesData: ActivityLog[] = [];
      snapshot.forEach((doc) => {
        activitiesData.push({ id: doc.id, ...doc.data() } as ActivityLog);
      });
      setActivities(activitiesData);
    });

    return () => unsubscribe();
  }, []);

  const getIcon = (type: string) => {
    switch (type) {
      case 'success':
        return <CheckCircle2 className="w-4 h-4 text-green-500" />;
      case 'warning':
        return <AlertTriangle className="w-4 h-4 text-yellow-500" />;
      case 'error':
        return <XCircle className="w-4 h-4 text-red-500" />;
      default:
        return <Info className="w-4 h-4 text-blue-500" />;
    }
  };

  const getTextColor = (type: string) => {
    switch (type) {
      case 'success':
        return 'text-green-400';
      case 'warning':
        return 'text-yellow-400';
      case 'error':
        return 'text-red-400';
      case 'admin':
        return 'text-purple-400';
      case 'event':
        return 'text-blue-400';
      default:
        return 'text-blue-400';
    }
  };

  return (
    <div className="backdrop-blur-xl bg-[rgba(15,15,20,0.6)] border border-red-600/30 rounded-xl p-6 h-[600px] flex flex-col">
      <div className="flex items-center gap-2 mb-4">
        <Activity className="w-5 h-5 text-red-600" />
        <h2 className="text-xl font-['Orbitron'] text-white">Live Activity Feed</h2>
      </div>

      <div className="flex-1 overflow-y-auto space-y-2 pr-2 custom-scrollbar">
        <AnimatePresence initial={false}>
          {activities.map((activity) => (
            <motion.div
              key={activity.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ duration: 0.3 }}
              className="bg-[rgba(15,15,20,0.8)] border border-red-600/10 rounded-lg p-3"
            >
              <div className="flex items-start gap-3">
                <div className="flex-shrink-0 mt-0.5">
                  {getIcon(activity.type)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-sm font-['JetBrains_Mono'] text-white font-medium">
                      {activity.teamId ?? activity.teamName ?? "Unknown team"}
                    </span>
                    <span className="text-xs text-gray-500 flex-shrink-0">
                      {formatTimestamp(activity.timestamp)}
                    </span>
                  </div>
                  <p className={`text-sm ${getTextColor(activity.type)}`}>
                    {activity.message}
                  </p>
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {activities.length === 0 && (
          <div className="text-center text-gray-500 py-8">
            <Activity className="w-12 h-12 mx-auto mb-2 opacity-20" />
            <p className="text-sm">No activity yet</p>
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
