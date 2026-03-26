import { Info } from "lucide-react";
import { motion } from "motion/react";

export function DemoModeIndicator() {
  return (
    <motion.div
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      className="fixed top-4 left-1/2 -translate-x-1/2 z-50 backdrop-blur-xl bg-yellow-600/20 border border-yellow-600/50 rounded-lg px-4 py-2 shadow-lg"
    >
      <div className="flex items-center gap-2">
        <Info className="w-4 h-4 text-yellow-500" />
        <span className="text-sm text-yellow-300 font-['JetBrains_Mono']">
          Demo Mode: Configure Firebase in /src/lib/firebase.ts
        </span>
      </div>
    </motion.div>
  );
}
