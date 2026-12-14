"use client";

import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/app/hooks/useAuth";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import { AuthVaultShell } from "@/app/components/global";
import { Loader2, Mail, AlertCircle, CheckCircle } from "lucide-react";

export default function ForgotPasswordPage() {
  const { forgotPassword } = useAuth();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [resetUrl, setResetUrl] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);
    try {
      const result = await forgotPassword(email);
      if (result.reset_url) {
        setResetUrl(result.reset_url);
      }
      setSuccess(true);
    } catch (err: any) {
      setError(err.response?.data?.detail || "Failed to send reset link");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthVaultShell
      headline="Recover Vault Access"
      subtitle="Request an encrypted password recovery link for your workspace account."
    >
      {success ? (
        <div className="space-y-5 text-center">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto">
            <CheckCircle className="w-7 h-7 text-emerald-400" />
          </div>
          <div>
            <h1 className="text-2xl font-display font-bold text-white mb-1.5">Check your email</h1>
            <p className="text-sm text-slate-400">
              We sent a recovery link to <strong className="text-white">{email}</strong>
            </p>
          </div>
          <p className="text-xs text-slate-400">
            {resetUrl
              ? "Local development mode: open the recovery URL directly below."
              : "Click the link in your inbox within 60 minutes to set a new password."}
          </p>
          {resetUrl && (
            <a
              href={resetUrl}
              className="block p-3 rounded-xl bg-sky-500/10 border border-sky-500/25 text-xs font-mono text-sky-300 hover:text-sky-200 break-all"
            >
              Open password reset page →
            </a>
          )}
          <div className="flex flex-col gap-2.5 pt-2">
            <Button
              variant="outline"
              className="w-full"
              onClick={() => {
                setSuccess(false);
                setEmail("");
              }}
            >
              Try another email
            </Button>
            <Link href="/login" className="text-sm text-sky-400 hover:text-sky-300">
              Back to sign in
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="mb-7">
            <h1 className="text-2xl font-display font-bold text-white mb-1.5">Forgot password?</h1>
            <p className="text-sm text-slate-400">Enter your email and we&apos;ll issue a reset link</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-300 text-sm">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="email" className="text-slate-300">
                Email Address
              </Label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <Input
                  id="email"
                  type="email"
                  placeholder="you@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-10"
                  required
                />
              </div>
            </div>

            <Button type="submit" className="w-full h-11" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Sending...
                </>
              ) : (
                "Send reset link"
              )}
            </Button>
          </form>

          <p className="text-center text-sm text-slate-400 mt-6">
            Remember your password?{" "}
            <Link href="/login" className="text-sky-400 hover:text-sky-300 font-medium">
              Sign in
            </Link>
          </p>
        </>
      )}
    </AuthVaultShell>
  );
}
