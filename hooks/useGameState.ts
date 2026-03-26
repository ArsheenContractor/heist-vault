"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  endGame,
  getGameStateSnapshot,
  getRemainingTime,
  listenGameState,
  type GameStateDoc,
} from "@/lib/gameEngine";
import { triggerSecurityForAllActiveTeams } from "@/lib/securityEngine";

const DEFAULT_GAME_STATE: GameStateDoc = {
  roundActive: false,
  startTime: null,
  duration: 0,
  globalEventActive: false,
};

export function useGameState() {
  const [gameState, setGameState] = useState<GameStateDoc>(DEFAULT_GAME_STATE);
  const [remainingTime, setRemainingTime] = useState<number>(0);

  const endedRef = useRef(false);
  const chaosTriggeredRef = useRef(false);

  const isActive = gameState.roundActive;
  const hasStarted = useMemo(() => gameState.startTime !== null, [gameState.startTime]);

  useEffect(() => {
    const unsub = listenGameState((gs) => {
      setGameState(gs);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const tick = () => {
      setRemainingTime(getRemainingTime(gameState));
    };

    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [gameState]);

  // Periodically re-sync from Firestore so remaining time doesn't drift.
  useEffect(() => {
    const intervalMs = 5000;

    const resync = async () => {
      const snap = await getGameStateSnapshot();
      setGameState(snap);
      setRemainingTime(getRemainingTime(snap));
    };

    const t = setInterval(() => {
      void resync();
    }, intervalMs);

    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!isActive) {
      endedRef.current = false;
      return;
    }

    if (!endedRef.current && remainingTime <= 0) {
      endedRef.current = true;
      void endGame();
    }
  }, [isActive, remainingTime]);

  useEffect(() => {
    if (gameState.globalEventActive) {
      // Avoid triggering multiple times during the same active window.
      if (chaosTriggeredRef.current) return;
      chaosTriggeredRef.current = true;
      void triggerSecurityForAllActiveTeams();
      return;
    }

    chaosTriggeredRef.current = false;
  }, [gameState.globalEventActive]);

  return { gameState, remainingTime, isActive, hasStarted };
}

