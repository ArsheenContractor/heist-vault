"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { QuestionManager } from "@/components/QuestionManager";
import { LiveTeamMonitoring } from "@/components/LiveTeamMonitoring";
import { LiveActivityFeed } from "@/components/LiveActivityFeed";
import { useGameState } from "@/hooks/useGameState";
import { endGame, startGame, triggerChaosEvent } from "@/lib/gameEngine";

function formatTime(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

export function AdminPanel() {
  const { remainingTime, gameState, isActive } = useGameState();

  const handleStartGame = async () => {
    try {
      await startGame(45);
      toast.success("Game started (45 minutes).");
    } catch (error) {
      console.error("Failed to start game:", error);
      toast.error("Failed to start game.");
    }
  };

  const handleEndGame = async () => {
    try {
      await endGame();
      toast.success("Game ended and leaderboard finalized.");
    } catch (error) {
      console.error("Failed to end game:", error);
      toast.error("Failed to end game.");
    }
  };

  const handleTriggerChaos = async () => {
    try {
      await triggerChaosEvent();
      toast.success("Chaos event triggered.");
    } catch (error) {
      console.error("Failed to trigger chaos event:", error);
      toast.error("Failed to trigger chaos event.");
    }
  };

  return (
    <div className="min-h-screen bg-black p-6 md:p-10">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold text-white font-['Orbitron']">
              Heist Control Center
            </h1>
            <div className="text-sm text-gray-400 font-['JetBrains_Mono'] mt-2">
              Game status:{" "}
              <span className="text-white">
                {isActive ? "Round in progress" : "Waiting / Ended"}
              </span>
            </div>
            <div className="text-sm text-gray-400 font-['JetBrains_Mono']">
              Remaining time:{" "}
              <span className="text-white">{formatTime(remainingTime)}</span>
            </div>
            {gameState.duration > 0 && (
              <div className="text-xs text-gray-600 font-['JetBrains_Mono'] mt-1">
                Duration: {gameState.duration} minutes
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              onClick={() => void handleStartGame()}
              className="bg-red-600 hover:bg-red-700 text-white"
              disabled={gameState.roundActive}
            >
              Start Game
            </Button>
            <Button
              type="button"
              onClick={() => void handleEndGame()}
              variant="outline"
              className="border-red-600 text-white hover:bg-red-600/10"
              disabled={!gameState.roundActive}
            >
              End Game
            </Button>
            <Button
              type="button"
              onClick={() => void handleTriggerChaos()}
              className="bg-red-600 hover:bg-red-700 text-white"
              disabled={!gameState.roundActive || gameState.globalEventActive}
            >
              Trigger Chaos Event
            </Button>
          </div>
        </div>

        <Tabs defaultValue="questions">
          <TabsList>
            <TabsTrigger value="questions">Questions</TabsTrigger>
            <TabsTrigger value="monitoring">Monitoring</TabsTrigger>
            <TabsTrigger value="activity">Activity</TabsTrigger>
          </TabsList>

          <TabsContent value="questions">
            <Card className="border-red-600/30 bg-[rgba(15,15,20,0.6)]">
              <CardHeader>
                <CardTitle className="text-white font-['Orbitron']">
                  Questions
                </CardTitle>
              </CardHeader>
              <CardContent>
                <QuestionManager />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="monitoring">
            <Card className="border-red-600/30 bg-[rgba(15,15,20,0.6)]">
              <CardHeader>
                <CardTitle className="text-white font-['Orbitron']">
                  Monitoring
                </CardTitle>
              </CardHeader>
              <CardContent>
                <LiveTeamMonitoring />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="activity">
            <Card className="border-red-600/30 bg-[rgba(15,15,20,0.6)]">
              <CardHeader>
                <CardTitle className="text-white font-['Orbitron']">
                  Activity
                </CardTitle>
              </CardHeader>
              <CardContent>
                <LiveActivityFeed />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

