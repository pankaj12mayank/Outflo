"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useAuth } from "@/app/hooks/useAuth";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import { AuthVaultShell } from "@/app/components/global";
import { Loader2, Mail, AlertCircle, Sparkles } from "lucide-react";

function MagicLinkForm() {
  const { requestMagicLink } = useAuth();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);
    try {
      await requestMagicLink(email);
      setSuccess(true);
    } catch (err: any) {
      setError(err.response?.data?.detail || "Failed to send magic link");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthVaultShell
      headline="Passwordless Magic Link"
      subtitle="Authenticate cleanly into your Outflo workspace without typing a password."
    >
      {success ? (
        <div className="space-y-5 text-center">
          <div className="w-14 h-14 bg-emerald-500/15 rounded-2xl border border-emerald-500/25 flex items-center justify-center mx-auto">
            <Mail className="w-7 h-7 text-emerald-400" />
          </div>
          <div>
            <h1 className="text-2xl font-display font-bold text-white mb-1.5">Check your email</h1>
            <p className="text-sm text-slate-400">
              We&apos;ve sent a magic link to <strong className="text-white">{email}</strong>
            </p>
          </div>
          <p className="text-xs text-slate-400">Click the sign-in link in your email within 15 minutes.</p>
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
              Back to password login
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="mb-7">
            <div className="inline-flex items-center gap-1.5 text-xs font-mono text-emerald-400 mb-2">
              <Sparkles className="w-3.5 h-3.5" />
              ONE-CLICK LOGIN
            </div>
            <h1 className="text-2xl font-display font-bold text-white mb-1.5">Magic Link</h1>
            <p className="text-sm text-slate-400">Enter your email to receive an instant access link</p>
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
                "Send Magic Link"
              )}
            </Button>
          </form>

          <p className="text-center text-sm text-slate-400 mt-6">
            <Link href="/login" className="text-sky-400 hover:text-sky-300 font-medium">
              Back to password login
            </Link>
          </p>
        </>
      )}
    </AuthVaultShell>
  );
}

export default function MagicLinkPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#050508] flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-sky-400" />
        </div>
      }
    >
      <MagicLinkForm />
    </Suspense>
  );
}
