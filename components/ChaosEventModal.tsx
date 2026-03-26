import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Zap } from "lucide-react";
import { motion } from "motion/react";
import { toast } from "sonner";

interface ChaosEventModalProps {
  isOpen: boolean;
  onClose: () => void;
  challenge?: {
    title: string;
    description: string;
    question: string;
    answer: string;
  };
}

export function ChaosEventModal({ isOpen, onClose, challenge }: ChaosEventModalProps) {
  const [answer, setAnswer] = useState("");

  const handleSubmit = () => {
    if (!challenge) return;

    const userAnswer = answer.trim().toLowerCase();
    const correctAnswer = challenge.answer.toLowerCase();

    if (userAnswer === correctAnswer) {
      toast.success("Chaos challenge solved!");
      onClose();
    } else {
      toast.error("Incorrect answer. Try again!");
    }
  };

  if (!challenge) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-[#050507] border-purple-600 max-w-3xl">
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="space-y-6"
        >
          <div className="text-center">
            <motion.div
              animate={{ 
                rotate: 360
              }}
              transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
              className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-purple-600/20 border-4 border-purple-600 mb-4"
            >
              <Zap className="w-12 h-12 text-purple-600" />
            </motion.div>

            <DialogHeader>
              <DialogTitle className="text-4xl font-['Orbitron'] text-purple-600 mb-2">
                🚨 {challenge.title}
              </DialogTitle>
            </DialogHeader>

            <p className="text-gray-400 mb-6 text-lg">
              {challenge.description}
            </p>
          </div>

          <div className="bg-[rgba(15,15,20,0.8)] border border-purple-600/30 rounded-lg p-8">
            <h3 className="text-xl font-['Orbitron'] text-white mb-4">GLOBAL CHALLENGE</h3>
            <p className="text-gray-300 mb-6 text-lg">{challenge.question}</p>

            <Input
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="Enter your answer..."
              className="bg-[rgba(15,15,20,0.8)] border-purple-600/30 text-white mb-4 text-lg p-6"
              onKeyPress={(e) => e.key === 'Enter' && handleSubmit()}
            />

            <Button
              onClick={handleSubmit}
              className="w-full bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800 text-white py-6 text-lg"
            >
              <span className="font-['Orbitron']">SUBMIT ANSWER</span>
            </Button>
          </div>

          <div className="text-center text-sm text-purple-500 font-['JetBrains_Mono']">
            ⚡ ALL TEAMS MUST SOLVE THIS CHALLENGE
          </div>
        </motion.div>
      </DialogContent>
    </Dialog>
  );
}
