import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AlertTriangle } from "lucide-react";
import { motion } from "motion/react";
import { toast } from "sonner";
import { addWarning, type SubQuest } from "@/lib/securityEngine";
import { logActivity } from "@/lib/activityLogger";

interface SecurityBreachModalProps {
  teamId: string;
  isOpen: boolean;
  subQuest: SubQuest | null;
  onClose: () => void;
  onSuccess: () => void;
}

function normalizeAnswer(value: string) {
  return value.toLowerCase().replace(/\s+/g, "");
}

export function SecurityBreachModal({
  teamId,
  isOpen,
  subQuest,
  onClose,
  onSuccess,
}: SecurityBreachModalProps) {
  const [answer, setAnswer] = useState("");

  useEffect(() => {
    if (isOpen) {
      setAnswer("");
    }
  }, [isOpen]);

  const handleSubmit = async () => {
    if (!subQuest) return;
    const userAnswer = normalizeAnswer(answer);
    const correctAnswer = normalizeAnswer(subQuest.answer);

    if (userAnswer === correctAnswer) {
      await logActivity(
        teamId,
        "success",
        `Completed security sub-quest: ${subQuest.title}`
      );
      toast.success("Sub-quest solved! Continuing...");
      onSuccess();
      onClose();
    } else {
      await addWarning(teamId);
      await logActivity(
        teamId,
        "warning",
        `Failed security sub-quest: ${subQuest.title}`
      );
      toast.error("Incorrect! Penalty applied");
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-[#050507] border-red-600 max-w-2xl">
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="space-y-6"
        >
          <div className="text-center">
            <motion.div
              animate={{ 
                rotate: [0, 5, -5, 0],
                scale: [1, 1.1, 1]
              }}
              transition={{ duration: 0.5, repeat: Infinity, repeatDelay: 1 }}
              className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-red-600/20 border-2 border-red-600 mb-4"
            >
              <AlertTriangle className="w-10 h-10 text-red-600" />
            </motion.div>

            <DialogHeader>
              <DialogTitle className="text-3xl font-['Orbitron'] text-red-600 mb-2">
                🚨 SECURITY BREACH DETECTED
              </DialogTitle>
            </DialogHeader>

            <p className="text-gray-400 mb-6">
              Your main challenge has been paused. Solve this sub-quest to continue.
            </p>
          </div>

          <div className="bg-[rgba(15,15,20,0.8)] border border-red-600/30 rounded-lg p-6">
            <h3 className="text-lg font-['Orbitron'] text-white mb-3">SUB-QUEST</h3>
            {!subQuest ? (
              <p className="text-gray-400 mb-4">No active sub-quest found.</p>
            ) : (
              <>
                <p className="text-white font-medium mb-2">{subQuest.title}</p>
                <p className="text-gray-300 mb-4">{subQuest.description}</p>
              </>
            )}

            <Input
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="Enter your answer..."
              className="bg-[rgba(15,15,20,0.8)] border-red-600/30 text-white mb-4"
              onKeyDown={(e) => e.key === "Enter" && void handleSubmit()}
            />

            <Button
              onClick={() => void handleSubmit()}
              disabled={!subQuest || !answer.trim()}
              className="w-full bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white"
            >
              <span className="font-['Orbitron']">SUBMIT</span>
            </Button>
          </div>

          <div className="text-center text-xs text-red-500 font-['JetBrains_Mono']">
            ⚠️ Resolve breach to resume main lock
          </div>
        </motion.div>
      </DialogContent>
    </Dialog>
  );
}