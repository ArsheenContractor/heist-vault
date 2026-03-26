import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyCed4ueA3IlTnQkK2u9kNsRHOMp0fwD4_Q",
  authDomain: "heist-vault-system.firebaseapp.com",
  projectId: "heist-vault-system",
  storageBucket: "heist-vault-system.firebasestorage.app",
  messagingSenderId: "615315604989",
  appId: "1:615315604989:web:19c7a8ef04a69ed4010594"
};

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();