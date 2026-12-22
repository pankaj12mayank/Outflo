"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/app/hooks/useAuth";
import { useSystemOwnerAuth } from "@/app/hooks/useSystemOwnerAuth";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import { AuthVaultShell } from "@/app/components/global";
import { SYSTEM_OWNER_EMAIL } from "@/app/lib/auth-constants";
import { Loader2, Mail, Lock, AlertCircle, Eye, EyeOff, Shield, ArrowRight } from "lucide-react";
import { cn } from "@/app/lib/utils";

/**
 * Only same-origin absolute paths are honored. Rejects "//host" (and
 * "/\\host" / control characters, which some browsers treat as
 * protocol-relative), preventing open redirects via ?redirect=.
 */
function safeRedirectTarget(value: string | null): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return null;
  if (value.includes("\\") || /[\u0000-\u001f]/.test(value)) return null;
  return value;
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTarget = safeRedirectTarget(searchParams.get("redirect"));
  const { login } = useAuth();
  const { login: systemOwnerLogin } = useSystemOwnerAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const isSystemOwner = email.toLowerCase() === SYSTEM_OWNER_EMAIL.toLowerCase();

  const getDeviceInfo = () => ({
    device_id:
      localStorage.getItem("device_id") ||
      `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    device_type: /Mobi|Android/i.test(navigator.userAgent) ? "mobile" : "desktop",
    browser: "Chrome",
    os: "Windows",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      if (isSystemOwner) {
        await systemOwnerLogin(email, password, getDeviceInfo());
        router.push(redirectTarget ?? "/system-owner/dashboard");
      } else {
        await login(email, password);
        router.push(redirectTarget ?? "/app/dashboard");
      }
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { detail?: string } } };
      const detail = ax.response?.data?.detail;
      const errorMsg = typeof detail === "string" ? detail : "Invalid email or password";
      console.error("Login error:", err);
      setError(errorMsg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthVaultShell>
      <div className="mb-7">
        <h1 className="text-2xl font-display font-bold tracking-tight text-white mb-1.5">
          Welcome back
        </h1>
        <p className="text-slate-400 text-sm">
          Sign in to your autonomous revenue workspace
        </p>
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
              className={cn(
                "pl-10 pr-10",
                isSystemOwner && "border-emerald-500/50 focus:border-emerald-400"
              )}
              required
            />
            {isSystemOwner && (
              <Shield className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-emerald-400" />
            )}
          </div>
          {isSystemOwner && (
            <p className="text-xs text-emerald-400 flex items-center gap-1.5 font-mono">
              <Shield className="w-3.5 h-3.5" />
              System Owner login detected
            </p>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="password" className="text-slate-300">
              Password
            </Label>
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-sky-400 hover:text-sky-300 transition-colors"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="pl-10 pr-10"
              required
            />
            <button
              type="button"
              aria-label={showPassword ? "Hide password" : "Show password"}
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <Button type="submit" className="w-full h-11 gap-2" disabled={isLoading}>
          {isLoading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Signing in…
            </>
          ) : (
            <>
              Sign in
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </Button>
      </form>

      <div className="mt-6 pt-5 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-2 text-sm text-slate-400">
        <span>
          New to Outflo?{" "}
          <Link href="/register" className="text-emerald-400 hover:text-emerald-300 font-medium">
            Create workspace
          </Link>
        </span>
        <Link href="/login/magic-link" className="text-xs text-sky-400 hover:text-sky-300">
          Use magic link →
        </Link>
      </div>
    </AuthVaultShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
