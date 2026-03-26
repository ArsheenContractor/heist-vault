import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";

export type ActivityType = "success" | "warning" | "event" | "admin";

export async function logActivity(
  teamId: string,
  type: ActivityType,
  message: string
) {
  await addDoc(collection(db, "activityLogs"), {
    teamId,
    type,
    message,
    timestamp: serverTimestamp(),
  });
}
