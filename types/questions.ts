export type QuestionType = "main-lock" | "sub-quest";

export type LockType = "algorithm" | "neural" | "crypto";

export type Question = {
  id: string;
  type: QuestionType;
  lockCategory: LockType;
  title: string;
  description: string;
  codeBlock?: string;
  options?: string[];
  correctAnswer: string;
  difficulty: string;
};

export type ActivityLog = {
  id: string;
  type: string;
  teamId?: string;
  teamName?: string;
  timestamp: unknown;
  message: string;
};
