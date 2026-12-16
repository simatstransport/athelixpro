"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { Activity, ShieldCheck, ArrowRight, AlertCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

function LoginContent() {
  const searchParams = useSearchParams();
  const errorParam = searchParams.get("error");
  const nextParam = searchParams.get("next");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    errorParam === "account_disabled"
      ? "Your account has been deactivated. Contact your Super Admin."
      : errorParam
        ? "Authentication failed. Please try signing in with Google again."
        : null
  );

  async function handleGoogleLogin() {
    try {
      setLoading(true);
      setError(null);
      const supabase = createClient();
      const redirectTo = `${window.location.origin}/auth/callback${
        nextParam ? `?next=${encodeURIComponent(nextParam)}` : ""
      }`;

      const { error: signInError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          queryParams: {
            access_type: "offline",
            prompt: "consent",
          },
        },
      });

      if (signInError) {
        setError(signInError.message);
        setLoading(false);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to initialize Google authentication. Check Supabase env vars."
      );
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#08090B] text-white flex items-center justify-center relative overflow-hidden px-4">
      {/* Subtle cinematic ambient radial gradients */}
      <div className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[720px] h-[420px] rounded-full bg-[#C6FF45]/8 blur-[140px]" />
      <div className="pointer-events-none absolute bottom-0 right-0 w-[420px] h-[320px] rounded-full bg-white/[0.02] blur-[120px]" />

      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: "easeOut" }}
        className="w-full max-w-md glass-panel rounded-2xl p-8 relative z-10 shadow-2xl"
      >
        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-xl bg-[#C6FF45] text-[#08090B] flex items-center justify-center shadow-lg lime-glow">
            <Activity className="w-6 h-6 stroke-[2.5]" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white">
              ATHLETIX <span className="text-[#C6FF45]">PRO</span>
            </h1>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#90949E]">
              Train Smart. Track Everything.
            </p>
          </div>
        </div>

        <div className="space-y-2 mb-7">
          <h2 className="text-2xl font-semibold tracking-tight">
            Sign in to your workspace
          </h2>
          <p className="text-sm text-[#90949E] leading-relaxed">
            Role-verified access for Coaches, Athletes, Super Admins, and
            Authorized Healthcare Professionals.
          </p>
        </div>

        {error && (
          <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-sm text-red-300">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        <button
          onClick={handleGoogleLogin}
          disabled={loading}
          className="w-full flex items-center justify-center gap-3 rounded-xl bg-[#C6FF45] hover:bg-[#d2ff6b] text-[#08090B] font-semibold py-3.5 px-5 transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed shadow-lg lime-glow"
        >
          <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
            />
          </svg>
          <span>{loading ? "Redirecting to Google..." : "Continue with Google"}</span>
          <ArrowRight className="w-4 h-4 ml-auto" />
        </button>

        <div className="mt-6 pt-5 border-t border-[#272B32] flex items-center gap-2.5 text-xs text-[#90949E]">
          <ShieldCheck className="w-4 h-4 text-[#C6FF45] shrink-0" />
          <span>
            Protected by Supabase Row-Level Security &amp; server-verified role
            isolation.
          </span>
        </div>
      </motion.div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#08090B] flex items-center justify-center text-[#90949E]">
          Loading authentication...
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
