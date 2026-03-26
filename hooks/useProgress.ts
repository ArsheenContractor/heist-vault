"use client";

import { useEffect, useState } from "react";
import {
  createProgressIfNotExists,
  listenProgress,
  type Progress,
} from "@/lib/progressEngine";

export function useProgress(teamId: string | null) {
  const [progress, setProgress] = useState<Progress | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!teamId) {
      setProgress(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    let unsub: (() => void) | undefined;
    let cancelled = false;

    void createProgressIfNotExists(teamId)
      .catch((err) => console.error("createProgressIfNotExists:", err))
      .finally(() => {
        if (cancelled) return;
        unsub = listenProgress(teamId, (p) => {
          setProgress(p);
          setLoading(false);
        });
      });

    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [teamId]);

  return { progress, loading };
}
