import { signInWithPopup, signOut } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { auth, db, googleProvider } from "@/lib/firebase";

export type TeamRole = "participant" | string;

export interface TeamUserData {
  uid: string;
  name: string;
  email: string;
  role: TeamRole;
  warnings: number;
  penaltyTime: number;
  finalTime: number;
  rank: number;
}

export interface LoginWithGoogleResult {
  user: TeamUserData;
  role: TeamRole;
}

export const loginWithGoogle = async (): Promise<LoginWithGoogleResult> => {
  const result = await signInWithPopup(auth, googleProvider);
  const firebaseUser = result.user;

  if (!firebaseUser.email) {
    throw new Error("Google account email is required.");
  }

  const teamRef = doc(db, "teams", firebaseUser.uid);
  const teamSnap = await getDoc(teamRef);

  if (!teamSnap.exists()) {
    const newTeam: TeamUserData = {
      uid: firebaseUser.uid,
      name: firebaseUser.displayName ?? "Unknown",
      email: firebaseUser.email,
      role: "participant",
      warnings: 0,
      penaltyTime: 0,
      finalTime: 0,
      rank: 0,
    };

    await setDoc(teamRef, newTeam);

    return {
      user: newTeam,
      role: newTeam.role,
    };
  }

  const existingTeam = teamSnap.data() as Omit<TeamUserData, "uid"> &
    Partial<Pick<TeamUserData, "uid">>;

  const user: TeamUserData = {
    uid: existingTeam.uid ?? firebaseUser.uid,
    name: existingTeam.name ?? firebaseUser.displayName ?? "Unknown",
    email: existingTeam.email ?? firebaseUser.email,
    role: existingTeam.role ?? "participant",
    warnings: existingTeam.warnings ?? 0,
    penaltyTime: existingTeam.penaltyTime ?? 0,
    finalTime: existingTeam.finalTime ?? 0,
    rank: existingTeam.rank ?? 0,
  };

  return {
    user,
    role: user.role,
  };
};

export const logout = async (): Promise<void> => {
  await signOut(auth);
};
