import { useState, useEffect } from "react";
import { collection, addDoc, updateDoc, deleteDoc, doc, onSnapshot, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Edit2, Trash2, Code2, Save, X } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { toast } from "sonner";

type QuestionKind = "coding" | "logic" | "cipher" | "subquest";

type ManagedQuestion = {
  id: string;
  type: QuestionKind;
  title: string;
  description: string;
  answer: string;
  digitOutput: string;
};

type QuestionForm = Omit<ManagedQuestion, "id">;

const QUESTION_KINDS: QuestionKind[] = ["coding", "logic", "cipher", "subquest"];

function normalizeKind(value: unknown): QuestionKind | null {
  if (typeof value !== "string") return null;
  if (QUESTION_KINDS.includes(value as QuestionKind)) return value as QuestionKind;
  return null;
}

function normalizeString(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

export function QuestionManager() {
  const [questions, setQuestions] = useState<ManagedQuestion[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [formData, setFormData] = useState<QuestionForm>({
    type: "coding",
    title: "",
    description: "",
    answer: "",
    digitOutput: "",
  });

  // Real-time listener for questions
  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, 'questions'), (snapshot) => {
      const questionsData: ManagedQuestion[] = [];
      snapshot.forEach((doc) => {
        const data = doc.data() as Record<string, unknown>;
        const kind = normalizeKind(data.type);
        if (!kind) return;

        questionsData.push({
          id: doc.id,
          type: kind,
          title: typeof data.title === "string" ? data.title : "",
          description: typeof data.description === "string" ? data.description : "",
          answer: normalizeString(data.answer ?? data.correctAnswer),
          digitOutput: normalizeString(data.digitOutput),
        });
      });
      setQuestions(questionsData);
    });

    return () => unsubscribe();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.title || !formData.description || !formData.answer || !formData.digitOutput) {
      toast.error("Please fill in all required fields");
      return;
    }

    try {
      if (editingId) {
        // Update existing question
        await updateDoc(doc(db, 'questions', editingId), {
          ...formData,
          updatedAt: serverTimestamp(),
        });
        toast.success("Question updated successfully!");
        setEditingId(null);
      } else {
        // Add new question
        await addDoc(collection(db, 'questions'), {
          ...formData,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        toast.success("Question added successfully!");
      }

      // Reset form
      setFormData({
        type: "coding",
        title: "",
        description: "",
        answer: "",
        digitOutput: "",
      });
    } catch (error) {
      console.error("Error saving question:", error);
      toast.error("Failed to save question");
    }
  };

  const handleEdit = (question: ManagedQuestion) => {
    const { id: _id, ...rest } = question;
    setFormData(rest);
    setEditingId(question.id);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this question?")) return;

    try {
      await deleteDoc(doc(db, 'questions', id));
      toast.success("Question deleted successfully!");
    } catch (error) {
      console.error("Error deleting question:", error);
      toast.error("Failed to delete question");
    }
  };

  const handleCancel = () => {
    setEditingId(null);
    setFormData({
      type: "coding",
      title: "",
      description: "",
      answer: "",
      digitOutput: "",
    });
  };

  const sortedQuestions = [...questions].sort((a, b) =>
    a.title.localeCompare(b.title)
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* LEFT PANEL - Question Editor */}
      <div className="backdrop-blur-xl bg-[rgba(15,15,20,0.6)] border border-red-600/30 rounded-xl p-6">
        <h2 className="text-xl font-['Orbitron'] text-white mb-6 flex items-center gap-2">
          <Code2 className="w-5 h-5 text-red-600" />
          {editingId ? 'Edit Question' : 'Add New Question'}
        </h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Question Type */}
          <div>
            <label className="block text-sm text-gray-400 mb-2">Question Type</label>
            <Select
              value={formData.type}
              onValueChange={(value: QuestionKind) =>
                setFormData({ ...formData, type: value })
              }
            >
              <SelectTrigger className="bg-[rgba(15,15,20,0.8)] border-red-600/30 text-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="coding">Coding</SelectItem>
                <SelectItem value="logic">Logic</SelectItem>
                <SelectItem value="cipher">Cipher</SelectItem>
                <SelectItem value="subquest">Subquest</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Question Title */}
          <div>
            <label className="block text-sm text-gray-400 mb-2">Question Title *</label>
            <Input
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              placeholder="Enter question title"
              className="bg-[rgba(15,15,20,0.8)] border-red-600/30 text-white"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm text-gray-400 mb-2">Description *</label>
            <Textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Enter question description"
              className="bg-[rgba(15,15,20,0.8)] border-red-600/30 text-white min-h-[100px]"
            />
          </div>

          {/* Answer */}
          <div>
            <label className="block text-sm text-gray-400 mb-2">Answer *</label>
            <Input
              value={formData.answer}
              onChange={(e) =>
                setFormData({ ...formData, answer: e.target.value })
              }
              placeholder="Enter correct answer"
              className="bg-[rgba(15,15,20,0.8)] border-red-600/30 text-white"
            />
          </div>

          <div>
            <label className="block text-sm text-gray-400 mb-2">
              digitOutput (required)
            </label>
            <Input
              inputMode="numeric"
              value={formData.digitOutput}
              onChange={(e) =>
                setFormData({ ...formData, digitOutput: e.target.value })
              }
              placeholder="e.g. 7"
              className="bg-[rgba(15,15,20,0.8)] border-red-600/30 text-white"
            />
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3 pt-2">
            <Button
              type="submit"
              className="flex-1 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white"
            >
              {editingId ? (
                <>
                  <Save className="w-4 h-4 mr-2" />
                  Update Question
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4 mr-2" />
                  Add Question
                </>
              )}
            </Button>
            {editingId && (
              <Button
                type="button"
                onClick={handleCancel}
                variant="ghost"
                className="text-gray-400 hover:text-white"
              >
                <X className="w-4 h-4 mr-2" />
                Cancel
              </Button>
            )}
          </div>
        </form>
      </div>

      {/* RIGHT PANEL - Question List */}
      <div className="backdrop-blur-xl bg-[rgba(15,15,20,0.6)] border border-red-600/30 rounded-xl p-6">
        <h2 className="text-xl font-['Orbitron'] text-white mb-6">Question List</h2>

        <div className="space-y-6">
          <div>
            <h3 className="text-lg font-['Orbitron'] text-red-500 mb-3">
              📚 QUESTIONS
            </h3>
            <div className="space-y-3">
              <AnimatePresence>
                {sortedQuestions.map((question) => (
                  <motion.div
                    key={question.id}
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="bg-[rgba(15,15,20,0.8)] border border-red-600/20 rounded-lg p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-xs font-['JetBrains_Mono'] text-red-500">
                            {question.type}
                          </span>
                          <span className="text-xs font-['JetBrains_Mono'] text-gray-300/80">
                            digitOutput:{" "}
                            <span className="text-white">{question.digitOutput}</span>
                          </span>
                        </div>
                        <h4 className="text-white font-medium mb-1 truncate">
                          {question.title}
                        </h4>
                        <p className="text-sm text-gray-400 line-clamp-2">
                          {question.description}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <Button
                          onClick={() => handleEdit(question)}
                          variant="ghost"
                          size="sm"
                          className="text-blue-500 hover:text-blue-400"
                        >
                          <Edit2 className="w-4 h-4" />
                        </Button>
                        <Button
                          onClick={() => handleDelete(question.id)}
                          variant="ghost"
                          size="sm"
                          className="text-red-500 hover:text-red-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
              {sortedQuestions.length === 0 && (
                <p className="text-center text-gray-500 py-4 text-sm">
                  No questions found
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
