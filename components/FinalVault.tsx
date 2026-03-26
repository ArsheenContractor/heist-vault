"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useProgress } from "@/hooks/useProgress";
import { unlockVault } from "@/lib/progressEngine";

type FinalVaultProps = {
  teamId: string;
};

function normalizeCode(value: string) {
  return value.replace(/\D/g, "").slice(0, 4);
}

export function FinalVault({ teamId }: FinalVaultProps) {
  const { progress, loading } = useProgress(teamId);
  const [code, setCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const alreadyUnlocked = Boolean(progress?.vaultUnlocked);

  const disabled = useMemo(() => {
    return loading || submitting || alreadyUnlocked;
  }, [alreadyUnlocked, loading, submitting]);

  const onSubmit = async () => {
    setError(null);
    setSuccess(false);

    const normalized = normalizeCode(code);
    if (normalized.length !== 4) {
      setError("Enter the 4-digit vault code.");
      return;
    }

    setSubmitting(true);
    try {
      const ok = await unlockVault(teamId, normalized);
      if (ok) {
        setSuccess(true);
        setError(null);
      } else {
        setSuccess(false);
        setError("Wrong code. Try again.");
      }
    } catch (e) {
      console.error(e);
      setSuccess(false);
      setError("Failed to unlock vault. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !progress) {
    return (
      <div className="w-full flex items-center justify-center text-gray-400 font-['JetBrains_Mono'] text-sm py-10">
        Loading vault…
      </div>
    );
  }

  return (
    <div className="w-full max-w-lg mx-auto backdrop-blur-xl bg-[rgba(15,15,20,0.6)] border border-red-600/30 rounded-xl p-6">
      <h2 className="text-xl font-['Orbitron'] text-white mb-2">
        Final Vault
      </h2>
      <p className="text-sm text-gray-400 mb-6">
        Enter the 4-digit code to unlock the vault.
      </p>

      {alreadyUnlocked && (
        <div className="mb-5 rounded-lg border border-green-500/30 bg-green-500/10 p-4">
          <div className="text-white font-['Orbitron']">Vault Unlocked 🎉</div>
          <div className="text-sm text-gray-200 mt-1">
            Proceed to physical treasure
          </div>
        </div>
      )}

      {success && !alreadyUnlocked && (
        <div className="mb-5 rounded-lg border border-green-500/30 bg-green-500/10 p-4">
          <div className="text-white font-['Orbitron']">Vault Unlocked 🎉</div>
          <div className="text-sm text-gray-200 mt-1">
            Proceed to physical treasure
          </div>
        </div>
      )}

      {error && (
        <div className="mb-5 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-gray-200">
          {error}
        </div>
      )}

      <div className="flex gap-3">
        <Input
          inputMode="numeric"
          placeholder="0000"
          value={code}
          disabled={disabled}
          onChange={(e) => setCode(normalizeCode(e.target.value))}
          aria-invalid={Boolean(error)}
          className="font-['JetBrains_Mono'] tracking-[0.35em] text-center"
        />
        <Button
          type="button"
          onClick={onSubmit}
          disabled={disabled}
          className="bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white"
        >
          Unlock Vault
        </Button>
      </div>

      <div className="mt-3 text-xs text-gray-500">
        {alreadyUnlocked ? "Vault access confirmed." : "Code is digits only."}
      </div>
    </div>
  );
}
