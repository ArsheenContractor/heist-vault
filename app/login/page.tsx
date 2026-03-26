"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { loginWithGoogle } from "@/services/authService";
import { useAuth } from "@/hooks/useAuth";

export default function LoginPage() {
  const router = useRouter();
  const { role, loading } = useAuth();
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (loading || !role) return;

    if (role === "admin") {
      router.replace("/admin");
      return;
    }

    router.replace("/dashboard");
  }, [loading, role, router]);

  const handleGoogleSignIn = async () => {
    setIsSigningIn(true);
    setError(null);

    try {
      const { role: nextRole } = await loginWithGoogle();

      if (nextRole === "admin") {
        router.replace("/admin");
        return;
      }

      router.replace("/dashboard");
    } catch (signInError) {
      console.error("Google sign-in failed:", signInError);
      setError("Unable to sign in with Google. Please try again.");
    } finally {
      setIsSigningIn(false);
    }
  };

  const isLoading = loading || isSigningIn;

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="flex w-full max-w-sm flex-col items-center gap-4 rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
        <h1 className="text-xl font-semibold text-gray-900">Login</h1>

        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={isLoading}
          className="w-full rounded-md bg-black px-4 py-2 text-sm font-medium text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isLoading ? "Loading..." : "Sign in with Google"}
        </button>

        {error ? <p className="text-sm text-red-600">{error}</p> : null}
      </div>
    </main>
  );
}
