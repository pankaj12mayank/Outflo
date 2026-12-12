"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { useAuth } from "@/app/hooks/useAuth";
import { useSystemOwnerAuth } from "@/app/hooks/useSystemOwnerAuth";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import { SYSTEM_OWNER_EMAIL } from "@/app/lib/auth-constants";
import { Loader2, Mail, Lock, AlertCircle, Zap, Eye, EyeOff, Shield } from "lucide-react";
import { cn } from "@/app/lib/utils";

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const { login: systemOwnerLogin } = useSystemOwnerAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const isSystemOwner = email.toLowerCase() === SYSTEM_OWNER_EMAIL.toLowerCase();

  const getDeviceInfo = () => {
    return {
      device_id: localStorage.getItem("device_id") || `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      device_type: /Mobi|Android/i.test(navigator.userAgent) ? "mobile" : "desktop",
      browser: "Chrome",
      os: "Windows"
    };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      if (email.toLowerCase() === SYSTEM_OWNER_EMAIL.toLowerCase()) {
        await systemOwnerLogin(email, password, getDeviceInfo());
        router.push("/system-owner/dashboard");
      } else {
        await login(email, password);
        router.push("/app/dashboard");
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
    <div className="min-h-screen flex items-center justify-center bg-[var(--color-bg-primary)] relative overflow-hidden">
      <div className="fixed inset-0 bg-gradient-mesh opacity-30" />
      <div className="absolute w-96 h-96 bg-purple-600/20 rounded-full blur-3xl -top-48 -left-48" />
      <div className="absolute w-80 h-80 bg-green-600/20 rounded-full blur-3xl -bottom-40 -right-40" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative w-full max-w-md p-8 rounded-2xl card-3d-surface border border-white/15 bg-[#0b0e18]/90 backdrop-blur-2xl shadow-[0_24px_70px_-16px_rgba(0,0,0,0.85)]"
      >
        <div className="text-center mb-8">
          <Link href="/landing" className="inline-flex items-center gap-3 mb-6">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-violet-600 to-fuchsia-600 flex items-center justify-center shadow-[0_10px_28px_-6px_rgba(139,92,246,0.65)]">
              <Zap className="w-6 h-6 text-white" />
            </div>
            <div className="text-left">
              <span className="text-2xl font-display font-bold tracking-tight block leading-none">Outflo</span>
              <span className="text-[11px] font-medium text-violet-300/90 tracking-wide">Powered by SSP</span>
            </div>
          </Link>
          <h1 className="text-2xl font-display font-bold mb-1.5">Welcome back</h1>
          <p className="text-slate-400 text-sm">Sign in to your autonomous revenue workspace</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <div className="flex items-center gap-2 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
              <AlertCircle className="w-5 h-5 flex-shrink-0" />
              {error}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <Input
                id="email"
                type="email"
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={cn(
                  "pl-10 bg-white/5 border-white/10",
                  email.toLowerCase() === SYSTEM_OWNER_EMAIL.toLowerCase() && "border-purple-500/50"
                )}
                required
              />
              {email.toLowerCase() === SYSTEM_OWNER_EMAIL.toLowerCase() && (
                <Shield className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-purple-400" />
              )}
            </div>
            {email.toLowerCase() === SYSTEM_OWNER_EMAIL.toLowerCase() && (
              <p className="text-xs text-purple-400 flex items-center gap-1">
                <Shield className="w-3 h-3" />
                System Owner login detected
              </p>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Password</Label>
              <Link href="/forgot-password" className="text-sm text-purple-400 hover:text-purple-300">
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pl-10 pr-10 bg-white/5 border-white/10"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          <Button type="submit" className="w-full" disabled={isLoading}>
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Signing in…
              </>
            ) : (
              "Sign in"
            )}
          </Button>
        </form>

        <p className="text-center text-sm text-slate-400 mt-6">
          Don&apos;t have an account?{" "}
          <Link href="/register" className="text-violet-400 hover:text-violet-300 font-medium">
            Register
          </Link>
        </p>
        <div className="mt-5 pt-4 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-500">
          <span>Powered by SSP</span>
          <span>MIT Licensed</span>
        </div>
      </motion.div>
    </div>
  );
}
