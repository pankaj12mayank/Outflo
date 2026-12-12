"use client";

import { Loader2, Mail, Lock, User, Building2, AlertCircle, CheckCircle, Zap,
         Phone, Globe, Users, Target, Sparkles, ArrowRight, ArrowLeft, Check, Eye, EyeOff } from "lucide-react";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/app/hooks/useAuth";
import { Button } from "@/app/components/premium/button";
import { Input } from "@/app/components/premium/input";
import { Select } from "@/app/components/ui/select";

type OnboardingStep = 1 | 2 | 3 | 4 | 5;

interface OnboardingData {
  // Step 1: Account
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  // Step 2: Organization
  organizationName: string;
  organizationWebsite: string;
  industry: string;
  companySize: string;
  // Step 3: Goals
  primaryGoal: string;
  targetAudience: string;
  monthlyLeads: string;
  // Step 4: Preferences
  emailProvider: string;
  timezone: string;
  // Step 5: Complete
}

const STEPS = [
  { id: 1, title: "Account", icon: User, description: "Create your account" },
  { id: 2, title: "Organization", icon: Building2, description: "Setup your company" },
  { id: 3, title: "Goals", icon: Target, description: "Define your objectives" },
  { id: 4, title: "Preferences", icon: Sparkles, description: "Configure settings" },
  { id: 5, title: "Complete", icon: Check, description: "You're all set!" },
];

const INDUSTRIES = [
  "SaaS / Technology",
  "E-commerce / Retail",
  "Healthcare",
  "Finance / Fintech",
  "Real Estate",
  "Education",
  "Marketing Agency",
  "Consulting",
  "Manufacturing",
  "Other"
];

const COMPANY_SIZES = [
  "1-10 employees",
  "11-50 employees",
  "51-200 employees",
  "201-500 employees",
  "500+ employees"
];

const GOALS = [
  { value: "lead_generation", label: "Lead Generation", desc: "Find and capture new leads" },
  { value: "outreach", label: "Cold Outreach", desc: "Scale personalized campaigns" },
  { value: "recruiting", label: "Recruiting", desc: "Source top talent" },
  { value: "sales", label: "Sales Outreach", desc: "Drive revenue through outreach" },
];

const TIMEZONES = [
  "America/New_York (EST)",
  "America/Chicago (CST)",
  "America/Denver (MST)",
  "America/Los_Angeles (PST)",
  "Europe/London (GMT)",
  "Europe/Paris (CET)",
  "Asia/Tokyo (JST)",
  "Asia/Shanghai (CST)",
  "Asia/Kolkata (IST)",
];

export default function RegisterPage() {
  const router = useRouter();
  const { register } = useAuth();
  
  const [currentStep, setCurrentStep] = useState<OnboardingStep>(1);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [passwordStrength, setPasswordStrength] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  
  const [data, setData] = useState<OnboardingData>({
    fullName: "",
    email: "",
    password: "",
    confirmPassword: "",
    organizationName: "",
    organizationWebsite: "",
    industry: "",
    companySize: "",
    primaryGoal: "",
    targetAudience: "",
    monthlyLeads: "",
    emailProvider: "",
    timezone: "",
  });

  const updateData = (field: keyof OnboardingData, value: string) => {
    setData(prev => ({ ...prev, [field]: value }));
    if (field === "password") {
      calculatePasswordStrength(value);
    }
  };

  const calculatePasswordStrength = (password: string) => {
    let strength = 0;
    if (password.length >= 8) strength++;
    if (/[A-Z]/.test(password)) strength++;
    if (/[a-z]/.test(password)) strength++;
    if (/\d/.test(password)) strength++;
    if (/[^A-Za-z0-9]/.test(password)) strength++;
    setPasswordStrength(strength);
  };

  const canProceed = (): boolean => {
    switch (currentStep) {
      case 1:
        return data.fullName.length >= 2 && 
               data.email.includes("@") && 
               data.password.length >= 8 &&
               data.password === data.confirmPassword;
      case 2:
        return data.organizationName.length >= 2;
      case 3:
        return data.primaryGoal.length > 0;
      case 4:
        return data.timezone.length > 0;
      default:
        return true;
    }
  };

  const handleNext = () => {
    if (canProceed()) {
      if (currentStep < 5) {
        setCurrentStep((prev) => (prev + 1) as OnboardingStep);
      }
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep((prev) => (prev - 1) as OnboardingStep);
    }
  };

  const handleQuickRegister = async () => {
    if (!canQuickSignup()) {
      setError("Please fill in Full Name, valid Email, Workspace/Company, and matching 8+ char password.");
      return;
    }
    setIsLoading(true);
    setError("");
    try {
      await register(
        data.email.trim(),
        data.password,
        data.fullName.trim(),
        (data.organizationName || `${data.fullName.split(" ")[0]}'s Workspace`).trim(),
        {
          primary_goal: data.primaryGoal || "lead_generation",
          timezone: data.timezone || "America/New_York (EST)",
        }
      );
    } catch (err: any) {
      const detail = err.response?.data?.detail;
      setError(
        Array.isArray(detail)
          ? detail.map((d: any) => d.msg || d).join(", ")
          : detail || "Registration failed. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const canQuickSignup = (): boolean => {
    return (
      data.fullName.trim().length >= 2 &&
      data.email.includes("@") &&
      data.password.length >= 8 &&
      data.password === data.confirmPassword
    );
  };

  const validationHint = (): string | null => {
    if (currentStep !== 1) return null;
    if (!data.fullName.trim()) return "Enter your full name to continue";
    if (!data.email.includes("@")) return "Enter a valid work email address";
    if (data.password.length < 8) return "Password must be at least 8 characters";
    if (data.password !== data.confirmPassword) return "Passwords do not match yet";
    return null;
  };

  const handleComplete = async () => {
    setIsLoading(true);
    setError("");

    try {
      await register(
        data.email,
        data.password,
        data.fullName,
        data.organizationName,
        {
          organization_website: data.organizationWebsite || undefined,
          industry: data.industry || undefined,
          company_size: data.companySize || undefined,
          primary_goal: data.primaryGoal || undefined,
          target_audience: data.targetAudience || undefined,
          monthly_leads: data.monthlyLeads || undefined,
          email_provider: data.emailProvider || undefined,
          timezone: data.timezone || undefined,
        }
      );
    } catch (err: any) {
      console.error("Registration error:", err);
      const detail = err.response?.data?.detail;
      if (Array.isArray(detail)) {
        setError(detail.map((d: any) => d.msg || d).join(", "));
      } else {
        setError(detail || "Registration failed. Please try again.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const strengthColors = ["bg-red-500", "bg-orange-500", "bg-yellow-500", "bg-green-500", "bg-green-600"];
  const strengthLabels = ["", "Very Weak", "Weak", "Fair", "Strong", "Very Strong"];

  return (
    <div className="min-h-screen bg-[#0a0a0f] flex flex-col">
      {/* Header */}
      <header className="p-6">
        <Link href="/landing" className="inline-flex items-center gap-2">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-purple-600 flex items-center justify-center">
            <Zap className="w-5 h-5 text-white" />
          </div>
          <span className="text-xl font-bold text-white">Outflo</span>
        </Link>
      </header>

      {/* Progress Steps */}
      <div className="px-8 py-4">
        <div className="flex items-center justify-center gap-2">
          {STEPS.map((step, index) => (
            <div key={step.id} className="flex items-center">
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: index * 0.1 }}
                className={cn(
                  "w-10 h-10 rounded-xl flex items-center justify-center text-sm font-semibold transition-all duration-300",
                  currentStep >= step.id
                    ? "bg-purple-500 text-white shadow-lg shadow-purple-500/30"
                    : "bg-white/5 text-gray-400 border border-white/10"
                )}
              >
                {currentStep > step.id ? (
                  <Check className="w-5 h-5" />
                ) : (
                  step.id
                )}
              </motion.div>
              {index < STEPS.length - 1 && (
                <div className={cn(
                  "w-16 h-0.5 mx-2",
                  currentStep > step.id ? "bg-purple-500" : "bg-white/10"
                )} />
              )}
            </div>
          ))}
        </div>
        <div className="text-center mt-4">
          <h2 className="text-lg font-semibold text-white">{STEPS[currentStep - 1].title}</h2>
          <p className="text-sm text-gray-400">{STEPS[currentStep - 1].description}</p>
        </div>
      </div>

      {/* Form Content */}
      <div className="flex-1 flex items-center justify-center p-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-lg"
        >
          <AnimatePresence mode="wait">
            {/* Step 1: Account */}
            {currentStep === 1 && (
              <motion.div
                key="step1"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-6"
              >
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-300">Full Name</label>
                  <div className="relative">
                    <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      id="fullName"
                      name="full_name"
                      type="text"
                      value={data.fullName}
                      onChange={(e) => updateData("fullName", e.target.value)}
                      placeholder="Alex Rivera"
                      className="w-full pl-12 pr-4 py-4 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-purple-500/50 focus:ring-2 focus:ring-purple-500/20"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-300">Company / Workspace Name (optional)</label>
                  <div className="relative">
                    <Building2 className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      id="organizationName"
                      name="organization_name"
                      type="text"
                      value={data.organizationName}
                      onChange={(e) => updateData("organizationName", e.target.value)}
                      placeholder="Acme Growth Labs"
                      className="w-full pl-12 pr-4 py-4 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-purple-500/50 focus:ring-2 focus:ring-purple-500/20"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-300">Email Address</label>
                  <div className="relative">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      id="email"
                      name="email"
                      type="email"
                      value={data.email}
                      onChange={(e) => updateData("email", e.target.value)}
                      placeholder="alex@company.com"
                      className="w-full pl-12 pr-4 py-4 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-purple-500/50 focus:ring-2 focus:ring-purple-500/20"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-300">Password</label>
                  <div className="relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      type={showPassword ? "text" : "password"}
                      value={data.password}
                      onChange={(e) => updateData("password", e.target.value)}
                      placeholder="Create a strong password"
                      className="w-full pl-12 pr-12 py-4 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-purple-500/50 focus:ring-2 focus:ring-purple-500/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white transition-colors"
                    >
                      {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                  {data.password && (
                    <div className="space-y-2">
                      <div className="flex gap-1">
                        {[1, 2, 3, 4, 5].map((level) => (
                          <div
                            key={level}
                            className={cn(
                              "h-1 flex-1 rounded-full transition-colors",
                              passwordStrength >= level ? strengthColors[passwordStrength - 1] : "bg-white/10"
                            )}
                          />
                        ))}
                      </div>
                      <p className="text-xs text-gray-400">{strengthLabels[passwordStrength]} password</p>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-300">Confirm Password</label>
                  <div className="relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      type={showConfirmPassword ? "text" : "password"}
                      value={data.confirmPassword}
                      onChange={(e) => updateData("confirmPassword", e.target.value)}
                      placeholder="Confirm your password"
                      className="w-full pl-12 pr-12 py-4 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-purple-500/50 focus:ring-2 focus:ring-purple-500/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white transition-colors"
                    >
                      {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                    {data.confirmPassword && data.password === data.confirmPassword && (
                      <CheckCircle className="absolute right-12 top-1/2 -translate-y-1/2 w-5 h-5 text-green-400" />
                    )}
                  </div>
                </div>
              </motion.div>
            )}

            {/* Step 2: Organization */}
            {currentStep === 2 && (
              <motion.div
                key="step2"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-6"
              >
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-300">Organization Name</label>
                  <div className="relative">
                    <Building2 className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      type="text"
                      value={data.organizationName}
                      onChange={(e) => updateData("organizationName", e.target.value)}
                      placeholder="Acme Inc."
                      className="w-full pl-12 pr-4 py-4 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-purple-500/50 focus:ring-2 focus:ring-purple-500/20"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-300">Website (Optional)</label>
                  <div className="relative">
                    <Globe className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      type="url"
                      value={data.organizationWebsite}
                      onChange={(e) => updateData("organizationWebsite", e.target.value)}
                      placeholder="https://acme.com"
                      className="w-full pl-12 pr-4 py-4 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-purple-500/50 focus:ring-2 focus:ring-purple-500/20"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-300">Industry</label>
                  <Select
                    value={data.industry}
                    onValueChange={(v) => updateData("industry", v)}
                    placeholder="Select your industry"
                    options={INDUSTRIES.map((ind) => ({ value: ind, label: ind }))}
                    className="h-14 bg-white/5 border-white/10"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-300">Company Size</label>
                  <Select
                    value={data.companySize}
                    onValueChange={(v) => updateData("companySize", v)}
                    placeholder="Select company size"
                    options={COMPANY_SIZES.map((size) => ({ value: size, label: size }))}
                    className="h-14 bg-white/5 border-white/10"
                  />
                </div>
              </motion.div>
            )}

            {/* Step 3: Goals */}
            {currentStep === 3 && (
              <motion.div
                key="step3"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-6"
              >
                <div className="space-y-3">
                  <label className="text-sm font-medium text-gray-300">Primary Goal</label>
                  <div className="grid grid-cols-2 gap-3">
                    {GOALS.map(goal => (
                      <motion.button
                        key={goal.value}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => updateData("primaryGoal", goal.value)}
                        className={cn(
                          "p-4 rounded-xl border text-left transition-all",
                          data.primaryGoal === goal.value
                            ? "bg-purple-500/20 border-purple-500 text-white"
                            : "bg-white/5 border-white/10 text-gray-300 hover:border-white/20"
                        )}
                      >
                        <div className="font-medium mb-1">{goal.label}</div>
                        <div className="text-xs text-gray-400">{goal.desc}</div>
                      </motion.button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-300">Target Audience</label>
                  <input
                    type="text"
                    value={data.targetAudience}
                    onChange={(e) => updateData("targetAudience", e.target.value)}
                    placeholder="e.g., VP of Sales at SaaS companies"
                    className="w-full px-4 py-4 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-purple-500/50 focus:ring-2 focus:ring-purple-500/20"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-300">Expected Monthly Leads</label>
                  <Select
                    value={data.monthlyLeads}
                    onValueChange={(v) => updateData("monthlyLeads", v)}
                    placeholder="Select range"
                    options={[
                      { value: "0-100", label: "0-100" },
                      { value: "100-500", label: "100-500" },
                      { value: "500-1000", label: "500-1000" },
                      { value: "1000-5000", label: "1000-5000" },
                      { value: "5000+", label: "5000+" },
                    ]}
                    className="h-14 bg-white/5 border-white/10"
                  />
                </div>
              </motion.div>
            )}

            {/* Step 4: Preferences */}
            {currentStep === 4 && (
              <motion.div
                key="step4"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-6"
              >
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-300">Timezone</label>
                  <Select
                    value={data.timezone}
                    onValueChange={(v) => updateData("timezone", v)}
                    placeholder="Select timezone"
                    options={TIMEZONES.map((tz) => ({ value: tz, label: tz }))}
                    className="h-14 bg-white/5 border-white/10"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-300">Email Provider (Optional)</label>
                  <input
                    type="text"
                    value={data.emailProvider}
                    onChange={(e) => updateData("emailProvider", e.target.value)}
                    placeholder="e.g., Gmail, Outlook, Custom SMTP"
                    className="w-full px-4 py-4 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-purple-500/50 focus:ring-2 focus:ring-purple-500/20"
                  />
                </div>

                <div className="p-4 bg-purple-500/10 border border-purple-500/20 rounded-xl">
                  <div className="flex items-start gap-3">
                    <Sparkles className="w-5 h-5 text-purple-400 mt-0.5" />
                    <div>
                      <h4 className="font-medium text-white mb-1">Ready to get started?</h4>
                      <p className="text-sm text-gray-400">
                        You're all set! Click complete to finish your registration and access the dashboard.
                      </p>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {/* Step 5: Complete */}
            {currentStep === 5 && (
              <motion.div
                key="step5"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="text-center py-12"
              >
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", delay: 0.2 }}
                  className="w-20 h-20 mx-auto mb-6 rounded-full bg-gradient-to-br from-green-500 to-green-600 flex items-center justify-center shadow-lg shadow-green-500/30"
                >
                  <Check className="w-10 h-10 text-white" />
                </motion.div>
                <h2 className="text-2xl font-bold text-white mb-2">You're all set!</h2>
                <p className="text-gray-400 mb-8">
                  Welcome to Outflo, {data.fullName}! Let's get you started.
                </p>
                
                {error && (
                  <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex items-center gap-3 mb-6">
                    <AlertCircle className="w-5 h-5 text-red-400" />
                    <p className="text-sm text-red-400">{error}</p>
                  </div>
                )}

                <Button
                  onClick={handleComplete}
                  isLoading={isLoading}
                  className="w-full"
                  size="lg"
                >
                  {isLoading ? "Creating Account..." : "Complete Setup"}
                </Button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Navigation Buttons */}
          {currentStep === 1 && error && (
            <div className="mt-4 p-3 rounded-xl bg-red-500/10 border border-red-500/25 flex items-center gap-2 text-xs text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {currentStep === 1 && validationHint() && (
            <p className="mt-4 text-xs text-slate-400">{validationHint()}</p>
          )}

          {currentStep < 5 && (
            <div className="flex flex-wrap items-center justify-between gap-3 mt-6">
              {currentStep > 1 ? (
                <button
                  onClick={handleBack}
                  className="flex items-center gap-2 px-4 py-2 text-gray-400 hover:text-white transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back
                </button>
              ) : (
                <Button
                  type="button"
                  onClick={handleQuickRegister}
                  isLoading={isLoading}
                  disabled={!canQuickSignup()}
                  rightIcon={<Zap className="w-4 h-4" />}
                >
                  Create Workspace Now
                </Button>
              )}

              <Button
                variant={currentStep === 1 ? "outline" : "primary"}
                onClick={handleNext}
                disabled={!canProceed()}
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                {currentStep === 1 ? "Full Setup Wizard" : "Continue"}
              </Button>
            </div>
          )}

          {/* Login Link */}
          <div className="mt-8 text-center">
            <span className="text-gray-400 text-sm">Already have an account? </span>
            <Link href="/login" className="text-purple-400 hover:text-purple-300 text-sm font-medium">
              Sign in
            </Link>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

function cn(...classes: (string | boolean | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}