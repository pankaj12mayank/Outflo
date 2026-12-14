"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/app/hooks/useAuth";
import { Button } from "@/app/components/ui/button";
import { AuthVaultShell } from "@/app/components/global";
import { Loader2, CheckCircle, AlertCircle } from "lucide-react";

function VerifyEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { verifyEmail } = useAuth();
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const tokenParam = searchParams.get("token");
    if (tokenParam) {
      verifyToken(tokenParam);
    } else {
      setStatus("error");
      setMessage("Verification token is missing");
    }
  }, [searchParams]);

  const verifyToken = async (token: string) => {
    try {
      await verifyEmail(token);
      setStatus("success");
      setMessage("Your email has been verified successfully!");
    } catch (err: any) {
      setStatus("error");
      setMessage(err.response?.data?.detail || "Failed to verify email");
    }
  };

  return (
    <AuthVaultShell
      headline="Identity Verification"
      subtitle="Confirming your cryptographic verification token for workspace access."
    >
      <div className="text-center space-y-5 py-4">
        {status === "loading" && (
          <>
            <div className="w-16 h-16 bg-sky-500/15 rounded-2xl border border-sky-500/25 flex items-center justify-center mx-auto">
              <Loader2 className="w-8 h-8 text-sky-400 animate-spin" />
            </div>
            <div>
              <h1 className="text-2xl font-display font-bold text-white mb-1.5">Verifying...</h1>
              <p className="text-sm text-slate-400">Please wait while we verify your email</p>
            </div>
          </>
        )}

        {status === "success" && (
          <>
            <div className="w-16 h-16 bg-emerald-500/15 rounded-2xl border border-emerald-500/25 flex items-center justify-center mx-auto">
              <CheckCircle className="w-8 h-8 text-emerald-400" />
            </div>
            <div>
              <h1 className="text-2xl font-display font-bold text-white mb-1.5">Email Verified</h1>
              <p className="text-sm text-slate-400">{message}</p>
            </div>
            <Button className="w-full h-11" onClick={() => router.push("/app/dashboard")}>
              Go to Dashboard
            </Button>
          </>
        )}

        {status === "error" && (
          <>
            <div className="w-16 h-16 bg-rose-500/15 rounded-2xl border border-rose-500/25 flex items-center justify-center mx-auto">
              <AlertCircle className="w-8 h-8 text-rose-400" />
            </div>
            <div>
              <h1 className="text-2xl font-display font-bold text-white mb-1.5">Verification Failed</h1>
              <p className="text-sm text-slate-400">{message}</p>
            </div>
            <div className="space-y-2.5 pt-2">
              <Button className="w-full h-11" onClick={() => router.push("/login")}>
                Back to Login
              </Button>
              <Button variant="outline" className="w-full" onClick={() => router.push("/forgot-password")}>
                Request New Link
              </Button>
            </div>
          </>
        )}
      </div>
    </AuthVaultShell>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#050508] flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-sky-400" />
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
