"use client";

import { useEffect, useMemo, useState } from "react";
import {
  collection,
  onSnapshot,
  query,
  where,
} from "firebase/firestore";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { SecurityBreachModal } from "@/components/SecurityBreachModal";
import { ArrowLeft, Send, CheckCircle2, XCircle, Lock, LockOpen } from "lucide-react";
import { db } from "@/lib/firebase";
import {
  completeLock,
  setCurrentLock,
} from "@/lib/progressEngine";
import { useProgress } from "@/hooks/useProgress";
import { logActivity } from "@/lib/activityLogger";
import { useSecurity } from "@/hooks/useSecurity";

export type VaultQuestionType = "coding" | "logic" | "cipher" | "subquest";

export type VaultQuestion = {
  id: string;
  type: VaultQuestionType;
  title: string;
  description: string;
  answer: string;
};

type MainLockQuestionType = "coding" | "logic" | "cipher";
type QuestionsByTypeMap = Record<MainLockQuestionType, VaultQuestion | null>;

const LOCK_DEFS = [
  {
    id: "algorithm-gate",
    label: "Algorithm Gate",
    questionType: "coding" as const,
  },
  {
    id: "neural-grid",
    label: "Neural Grid",
    questionType: "logic" as const,
  },
  {
    id: "crypto-vault",
    label: "Crypto Vault",
    questionType: "cipher" as const,
  },
];

type LockInterfaceProps = {
  teamId: string;
  teamName?: string;
};

function normalizeAnswer(s: string) {
  return s.toLowerCase().replace(/\s+/g, "");
}

export function LockInterface({ teamId, teamName = "Team" }: LockInterfaceProps) {
  const { progress, loading: progressLoading } = useProgress(teamId);
  const security = useSecurity();
  const { start, stop, isActive, currentSubQuest, resolveCurrent } = security;
  const [questionsByType, setQuestionsByType] = useState<QuestionsByTypeMap>({
    coding: null,
    logic: null,
    cipher: null,
  });
  const [questionsLoading, setQuestionsLoading] = useState(true);

  const [answer, setAnswer] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);

  useEffect(() => {
    const mainTypes: MainLockQuestionType[] = ["coding", "logic", "cipher"];
    let settledCount = 0;

    const markSettled = () => {
      settledCount += 1;
      if (settledCount >= mainTypes.length) {
        setQuestionsLoading(false);
      }
    };

    const unsubs = mainTypes.map((questionType) => {
      const q = query(
        collection(db, "questions"),
        where("type", "==", questionType)
      );

      return onSnapshot(
        q,
        (snapshot) => {
          const rows = snapshot.docs
            .map((docSnap) => {
              const data = docSnap.data() as Record<string, unknown>;
              return {
                id: docSnap.id,
                type: questionType,
                title: typeof data.title === "string" ? data.title : "Untitled",
                description:
                  typeof data.description === "string" ? data.description : "",
                answer: typeof data.answer === "string" ? data.answer : "",
              } as VaultQuestion;
            })
            .sort((a, b) => a.id.localeCompare(b.id));

          if (rows.length > 1) {
            console.warn(
              `Multiple '${questionType}' questions found. Using doc '${rows[0].id}' deterministically.`
            );
          }

          setQuestionsByType((prev) => ({
            ...prev,
            [questionType]: rows[0] ?? null,
          }));
          markSettled();
        },
        (err) => {
          console.error(`questions listener (${questionType}):`, err);
          setQuestionsByType((prev) => ({
            ...prev,
            [questionType]: null,
          }));
          markSettled();
        }
      );
    });

    return () => {
      unsubs.forEach((unsub) => unsub());
    };
  }, []);

  const activeLockDef = useMemo(() => {
    if (!progress?.currentLock) return null;
    return LOCK_DEFS.find((l) => l.id === progress.currentLock) ?? null;
  }, [progress?.currentLock]);

  const activeQuestion =
    activeLockDef && questionsByType[activeLockDef.questionType]
      ? questionsByType[activeLockDef.questionType]
      : null;

  useEffect(() => {
    setAnswer("");
    setSubmitted(false);
    setIsCorrect(false);
  }, [progress?.currentLock]);

  useEffect(() => {
    if (activeLockDef) {
      start(teamId);
    } else {
      stop();
    }

    return () => {
      stop();
    };
  }, [activeLockDef, teamId, start, stop]);

  const handleLockClick = async (lockId: string) => {
    if (!progress) return;
    if (progress.completedLocks.includes(lockId)) return;
    try {
      await setCurrentLock(teamId, lockId);
    } catch (e) {
      console.error(e);
    }
  };

  const handleBack = async () => {
    try {
      await setCurrentLock(teamId, null);
    } catch (e) {
      console.error(e);
    }
  };

  const handleSubmit = async () => {
    if (!activeLockDef || !activeQuestion) return;

    const ok =
      normalizeAnswer(answer) === normalizeAnswer(activeQuestion.answer);

    setIsCorrect(ok);
    setSubmitted(true);

    if (ok) {
      await logActivity(
        teamId,
        "success",
        `${teamName} completed ${activeLockDef.label}`
      );
      try {
        await completeLock(teamId, activeLockDef.id);
      } catch (e) {
        console.error(e);
      }
    } else {
      await logActivity(
        teamId,
        "warning",
        `${teamName} failed ${activeLockDef.label}`
      );
    }
  };

  if (progressLoading || !progress) {
    return (
      <div className="min-h-screen w-full bg-[#050507] flex items-center justify-center text-gray-400 font-['JetBrains_Mono'] text-sm">
        Loading vault…
      </div>
    );
  }

  if (activeLockDef) {
    return (
      <div className="min-h-screen w-full bg-[#050507] relative overflow-hidden">
        <div className="absolute inset-0 opacity-[0.02] bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzMDAiIGhlaWdodD0iMzAwIj48ZmlsdGVyIGlkPSJhIj48ZmVUdXJidWxlbmNlIGJhc2VGcmVxdWVuY3k9Ii43NSIgc3RpdGNoVGlsZXM9InN0aXRjaCIgdHlwZT0iZnJhY3RhbE5vaXNlIi8+PGZlQ29sb3JNYXRyaXggdHlwZT0ic2F0dXJhdGUiIHZhbHVlcz0iMCIvPjwvZmlsdGVyPjxwYXRoIGQ9Ik0wIDBoMzAwdjMwMEgweiIgZmlsdGVyPSJ1cmwoI2EpIiBvcGFjaXR5PSIuMDUiLz48L3N2Zz4=')]" />

        <div className="relative z-10 backdrop-blur-xl bg-[rgba(15,15,20,0.8)] border-b border-red-600/30">
          <div className="max-w-7xl mx-auto px-6 py-4">
            <Button
              type="button"
              onClick={() => void handleBack()}
              variant="ghost"
              className="text-gray-400 hover:text-red-600"
            >
              <ArrowLeft className="w-5 h-5 mr-2" />
              Back to Vault
            </Button>
          </div>
        </div>

        <div
          className={`relative z-10 max-w-4xl mx-auto px-6 py-12 ${
            isActive ? "pointer-events-none opacity-30" : ""
          }`}
        >
          <div className="backdrop-blur-xl bg-[rgba(15,15,20,0.6)] border border-red-600/30 rounded-2xl p-8 shadow-2xl">
            <h1 className="text-3xl font-['Orbitron'] font-bold text-white mb-2">
              {activeLockDef.label}
            </h1>
            <p className="text-sm text-gray-500 font-['JetBrains_Mono'] mb-6">
              {activeLockDef.questionType.toUpperCase()} challenge
            </p>

            {questionsLoading ? (
              <p className="text-gray-400 text-sm">Loading challenge…</p>
            ) : !activeQuestion ? (
              <p className="text-amber-400/90 text-sm">
                No question configured in Firestore for this lock type (
                {activeLockDef.questionType}).
              </p>
            ) : (
              <>
                <div className="bg-[rgba(15,15,20,0.8)] border border-red-600/20 rounded-xl p-6 mb-6">
                  <h3 className="text-lg font-['Orbitron'] text-red-500 mb-3">
                    CHALLENGE
                  </h3>
                  <p className="text-white font-medium mb-3">{activeQuestion.title}</p>
                  <p className="text-gray-300 leading-relaxed">
                    {activeQuestion.description}
                  </p>
                </div>

                <div className="mb-6">
                  <label className="block text-sm font-medium text-gray-400 mb-2">
                    Your answer
                  </label>
                  <Textarea
                    value={answer}
                    onChange={(e) => {
                      setAnswer(e.target.value);
                      setSubmitted(false);
                    }}
                    placeholder="Enter your answer here…"
                    className="w-full min-h-[120px] bg-[rgba(15,15,20,0.8)] border-red-600/30 focus:border-red-600 text-white placeholder:text-gray-500 font-['JetBrains_Mono']"
                  />
                </div>

                <Button
                  type="button"
                  onClick={() => void handleSubmit()}
                  disabled={!answer.trim() || !activeQuestion || isActive}
                  className="w-full bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white border border-red-500/50 shadow-lg shadow-red-600/20 transition-all duration-300 hover:shadow-red-600/40 disabled:opacity-50 py-6"
                >
                  <Send className="w-5 h-5 mr-2" />
                  <span className="font-['Orbitron'] tracking-wide">
                    SUBMIT ANSWER
                  </span>
                </Button>

                {submitted && (
                  <div
                    className={`mt-6 p-4 rounded-lg border ${
                      isCorrect
                        ? "bg-green-600/10 border-green-600/30"
                        : "bg-red-600/10 border-red-600/30"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {isCorrect ? (
                        <>
                          <CheckCircle2 className="w-5 h-5 text-green-500" />
                          <span className="text-green-500 font-['JetBrains_Mono']">
                            Correct — lock cleared.
                          </span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-5 h-5 text-red-500" />
                          <span className="text-red-500 font-['JetBrains_Mono']">
                            Incorrect. Try again.
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
        <SecurityBreachModal
          teamId={teamId}
          isOpen={isActive}
          subQuest={currentSubQuest}
          onClose={() => {
            /* Keep modal controlled by successful resolution only */
          }}
          onSuccess={() => {
            resolveCurrent();
          }}
        />
      </div>
    );
  }

  /* Hub — lock grid */
  return (
    <div className="min-h-screen w-full bg-[#050507] relative overflow-hidden">
      <div className="absolute inset-0 opacity-[0.02] bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzMDAiIGhlaWdodD0iMzAwIj48ZmlsdGVyIGlkPSJhIj48ZmVUdXJidWxlbmNlIGJhc2VGcmVxdWVuY3k9Ii43NSIgc3RpdGNoVGlsZXM9InN0aXRjaCIgdHlwZT0iZnJhY3RhbE5vaXNlIi8+PGZlQ29sb3JNYXRyaXggdHlwZT0ic2F0dXJhdGUiIHZhbHVlcz0iMCIvPjwvZmlsdGVyPjxwYXRoIGQ9Ik0wIDBoMzAwdjMwMEgweiIgZmlsdGVyPSJ1cmwoI2EpIiBvcGFjaXR5PSIuMDUiLz48L3N2Zz4=')]" />

      <div className="relative z-10 max-w-5xl mx-auto px-6 py-12">
        <h1 className="text-3xl font-['Orbitron'] font-bold text-white mb-2">
          Vault access
        </h1>
        <p className="text-gray-500 text-sm font-['JetBrains_Mono'] mb-10">
          {questionsLoading
            ? "Syncing challenges from Firestore…"
            : "Select a lock to begin. Progress syncs live."}
        </p>

        <div className="grid gap-6 md:grid-cols-3">
          {LOCK_DEFS.map((lock) => {
            const done = progress.completedLocks.includes(lock.id);
            const qRow = questionsByType[lock.questionType];

            return (
              <button
                key={lock.id}
                type="button"
                disabled={done || questionsLoading || !qRow}
                onClick={() => void handleLockClick(lock.id)}
                className={`text-left rounded-2xl border p-6 transition-all duration-300 backdrop-blur-xl ${
                  done
                    ? "border-green-600/40 bg-[rgba(15,15,20,0.5)] opacity-80 cursor-not-allowed"
                    : "border-red-600/30 bg-[rgba(15,15,20,0.6)] hover:border-red-500/60 hover:bg-[rgba(15,15,20,0.85)] cursor-pointer"
                }`}
              >
                <div className="flex items-center justify-between mb-4">
                  <span className="text-lg font-['Orbitron'] text-white">
                    {lock.label}
                  </span>
                  {done ? (
                    <LockOpen className="w-6 h-6 text-green-500 shrink-0" />
                  ) : (
                    <Lock className="w-6 h-6 text-red-500 shrink-0" />
                  )}
                </div>

                <div className="text-xs uppercase tracking-wider text-red-500/80 mb-2 font-['JetBrains_Mono']">
                  {lock.questionType}
                </div>

                {!qRow ? (
                  <p className="text-sm text-gray-500">
                    No question in Firestore for this type yet.
                  </p>
                ) : (
                  <>
                    <p className="text-white font-medium text-sm mb-2 line-clamp-2">
                      {qRow.title}
                    </p>
                    <p className="text-gray-400 text-sm line-clamp-4 leading-relaxed">
                      {qRow.description}
                    </p>
                  </>
                )}

                {done && (
                  <p className="mt-4 text-xs text-green-500 font-['JetBrains_Mono']">
                    Completed
                  </p>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-10 pt-6 border-t border-red-600/20 text-xs text-gray-600 font-['JetBrains_Mono'] text-center">
          {progress.completedLocks.length} / {LOCK_DEFS.length} locks cleared
        </div>
      </div>
    </div>
  );
}
