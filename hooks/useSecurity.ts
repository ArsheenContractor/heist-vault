"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { logActivity } from "@/lib/activityLogger";
import { db } from "@/lib/firebase";
import {
  getRandomSubQuest,
  startSecurityTimer,
  stopSecurityTimer,
  type SubQuest,
} from "@/lib/securityEngine";

export function useSecurity() {
  const [isActive, setIsActive] = useState(false);
  const [currentSubQuest, setCurrentSubQuest] = useState<SubQuest | null>(null);

  const teamIdRef = useRef<string | null>(null);
  const activeRef = useRef(false);
  const triggeringRef = useRef(false);
  const cooldownUntilRef = useRef(0);
  const securityControlUnsubRef = useRef<(() => void) | null>(null);
  const lastGlobalNonceRef = useRef<number | null>(null);

  useEffect(() => {
    activeRef.current = isActive;
  }, [isActive]);

  const triggerNow = useCallback(async () => {
    if (Date.now() < cooldownUntilRef.current) return;
    if (activeRef.current || triggeringRef.current) return;
    triggeringRef.current = true;

    try {
      const subQuest = await getRandomSubQuest();
      if (!subQuest) return;

      // Lock immediately to prevent overlapping triggers/modals.
      activeRef.current = true;
      setCurrentSubQuest(subQuest);
      setIsActive(true);

      if (teamIdRef.current) {
        await logActivity(teamIdRef.current, "event", "Security breach triggered");
      }
    } finally {
      triggeringRef.current = false;
    }
  }, []);

  const start = useCallback(
    (teamId: string) => {
      teamIdRef.current = teamId;
      startSecurityTimer(() => {
        void triggerNow();
      });

      if (!securityControlUnsubRef.current) {
        securityControlUnsubRef.current = onSnapshot(
          doc(db, "securityControl", "global"),
          (snap) => {
            const data = snap.data() as { nonce?: unknown } | undefined;
            const nonce =
              typeof data?.nonce === "number" ? data.nonce : null;

            // Prime on first read; only react to subsequent admin triggers.
            if (lastGlobalNonceRef.current === null) {
              lastGlobalNonceRef.current = nonce;
              return;
            }

            if (nonce !== null && nonce !== lastGlobalNonceRef.current) {
              lastGlobalNonceRef.current = nonce;
              void triggerNow();
            }
          }
        );
      }
    },
    [triggerNow]
  );

  const stop = useCallback(() => {
    stopSecurityTimer();
    securityControlUnsubRef.current?.();
    securityControlUnsubRef.current = null;
    lastGlobalNonceRef.current = null;
    activeRef.current = false;
    triggeringRef.current = false;
    setIsActive(false);
    setCurrentSubQuest(null);
  }, []);

  const resolveCurrent = useCallback(() => {
    // Enforce a minimum 2-minute cooldown after sub-quest resolution.
    cooldownUntilRef.current = Date.now() + 2 * 60 * 1000;
    activeRef.current = false;
    setIsActive(false);
    setCurrentSubQuest(null);
  }, []);

  return {
    isActive,
    currentSubQuest,
    start,
    stop,
    triggerNow,
    resolveCurrent,
  };
}
