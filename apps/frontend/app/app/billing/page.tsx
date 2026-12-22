"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  CreditCard,
  Calendar,
  TrendingUp,
  Download,
  Plus,
  Check,
  Zap,
  ArrowRight,
  Receipt,
  Clock,
  X,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { cn } from "@/app/lib/utils";
import { Button } from "@/app/components/ui/button";
import { Badge } from "@/app/components/ui/badge";
import { Card3D, AIStatusRibbon } from "@/app/components/global";
import {
  Modal,
  ModalHeader,
  ModalTitle,
  ModalContent,
  ModalFooter,
} from "@/app/components/premium/modal";
import { toast } from "@/app/components/toast";
import api, { billingAPI } from "@/app/lib/api";
import { useAuth } from "@/app/hooks/useAuth";

interface Subscription {
  id: string;
  plan_name: string;
  status: string;
  current_period_end: string;
  price_amount?: number | string | null;
  plan?: { price_monthly?: number | string | null };
}

interface Invoice {
  id: string;
  invoice_number: string;
  total: number | null;
  status: string;
  created_at: string;
}

interface Usage {
  name: string;
  used: number;
  limit: number;
  percentage: number;
  unlimited?: boolean;
}

type LandingPlan = {
  id?: string;
  name: string;
  price: string;
  price_monthly?: number;
  features?: string[];
  popular?: boolean;
};

function toFiniteNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(String(value).replace(/[$,]/g, ""));
  return Number.isFinite(parsed) ? parsed : null;
}

function humanizeResource(resource: string): string {
  return resource
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function downloadCsv(rows: (string | number | null)[][], filename: string) {
  const csv = rows
    .map((row) => row.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(","))
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function BillingPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [usage, setUsage] = useState<Usage[]>([]);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showSubscriptionModal, setShowSubscriptionModal] = useState(false);
  const [plans, setPlans] = useState<LandingPlan[]>([]);
  const [selectedPlan, setSelectedPlan] = useState("");
  const [subscribing, setSubscribing] = useState(false);

  useEffect(() => {
    fetchBillingData();
  }, []);

  const fetchBillingData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [subscriptionRes, invoicesRes, plansRes] = await Promise.all([
        billingAPI.subscriptions(),
        billingAPI.invoices(),
        billingAPI.landingPlans(),
      ]);

      const pricing = plansRes.data?.pricing || plansRes.data?.plans || [];
      if (Array.isArray(pricing) && pricing.length > 0) {
        setPlans(pricing);
      }

      if (subscriptionRes.data) {
        const data = subscriptionRes.data;
        const sub = Array.isArray(data) 
          ? data.find((s: any) => s.status === "active") 
          : data;
        setSubscription(sub || null);
        if (sub?.plan_name) {
          setSelectedPlan(sub.plan_name);
        }
      } else {
        setSubscription(null);
      }

      const invoiceData = invoicesRes.data;
      if (Array.isArray(invoiceData)) {
        setInvoices(invoiceData.slice(0, 5).map((inv: any) => ({
          id: inv._id || inv.id,
          invoice_number: inv.invoice_number || inv.id,
          total: toFiniteNumber(inv.total ?? inv.amount),
          status: inv.status || "pending",
          created_at: inv.created_at || inv.issue_date || inv.date,
        })));
      } else {
        setInvoices([]);
      }

      try {
        const usageRes = await api.get("/api/v1/usage/limits/me");
        const limits = (usageRes.data?.limits || {}) as Record<
          string,
          { current?: number; limit?: number } | undefined
        >;
        setUsage(
          Object.entries(limits).map(([resource, info]) => {
            const used = toFiniteNumber(info?.current) ?? 0;
            const rawLimit = toFiniteNumber(info?.limit);
            const unlimited = rawLimit !== null && rawLimit < 0;
            const limit = unlimited ? 0 : rawLimit ?? 0;
            return {
              name: humanizeResource(resource),
              used,
              limit,
              percentage: limit > 0 ? Math.round((used / limit) * 1000) / 10 : 0,
              unlimited,
            };
          })
        );
      } catch {
        setUsage([]);
      }

    } catch (err: any) {
      console.error("Failed to fetch billing data:", err);
      const errorMessage = err?.response?.data?.detail || err?.message || "Failed to load billing data. Please try again.";
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const downloadInvoiceCsv = (items: Invoice[], filename: string) => {
    if (items.length === 0) {
      toast.info("No invoices to download");
      return;
    }
    downloadCsv(
      [
        ["Invoice Number", "Status", "Date", "Total"],
        ...items.map((invoice) => [
          invoice.invoice_number,
          invoice.status,
          invoice.created_at,
          invoice.total ?? "",
        ]),
      ],
      filename
    );
    toast.success("Invoice export ready", `${items.length} invoice(s) downloaded as CSV.`);
  };

  const handleDownloadInvoice = (invoice: Invoice) => {
    downloadInvoiceCsv([invoice], `${invoice.invoice_number || invoice.id}.csv`);
  };

  const handleDownloadAllInvoices = () => {
    downloadInvoiceCsv(invoices, "outflo-invoices.csv");
  };

  const handleSubscribe = async (plan: LandingPlan) => {
    const orgId = user?.organization?.id;
    if (!plan.id || !orgId) {
      toast.error("Cannot subscribe", "Plan or organization context is missing.");
      return;
    }
    setSubscribing(true);
    try {
      await billingAPI.createSubscription({
        organization_id: String(orgId),
        plan_id: plan.id,
        plan_name: plan.name,
        price_amount: toFiniteNumber(plan.price_monthly ?? plan.price) ?? 0,
        billing_interval: "monthly",
        trial_days: 0,
      });
      setSelectedPlan(plan.name);
      setShowSubscriptionModal(false);
      toast.success("Subscription updated", `Subscribed to ${plan.name}`);
      await fetchBillingData();
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      toast.error("Subscription failed", detail || "Could not create subscription");
    } finally {
      setSubscribing(false);
    }
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return "N/A";
    try {
      return new Date(dateStr).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      });
    } catch {
      return dateStr;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-sky-500" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 rounded-2xl border border-red-500/20 bg-red-500/10 text-center">
        <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
        <h3 className="text-xl font-semibold mb-2">Oops! Something went wrong</h3>
        <p className="text-gray-400 mb-4">{error}</p>
        <Button onClick={fetchBillingData} variant="outline">
          Try Again
        </Button>
      </div>
    );
  }

  const hasSubscription = subscription !== null;
  const planName = subscription?.plan_name || null;
  const planPrice = toFiniteNumber(subscription?.price_amount ?? subscription?.plan?.price_monthly);
  const nextBilling = subscription?.current_period_end || null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold mb-2">Billing</h1>
          <p className="text-gray-400">Manage your subscription and payment methods</p>
        </div>
        <Button variant="outline" className="gap-2" onClick={handleDownloadAllInvoices}>
          <Download className="w-4 h-4" />
          Download Invoices
        </Button>
      </div>

      <AIStatusRibbon compact />

      <Card3D className="p-6 border-sky-500/30" glowColor="blue" hoverEffect="lift">
        <div className="flex items-start justify-between mb-6">
          <div>
            <div className="flex items-center gap-2 mb-2">
              {hasSubscription ? (
                <Badge className="bg-sky-500/10 text-sky-400 border-sky-500/20">
                  <Zap className="w-3 h-3 mr-1" />
                  {planName ? `${planName} Plan` : "Active Plan"}
                </Badge>
              ) : (
                <Badge className="bg-gray-500/10 text-gray-400 border-gray-500/20">
                  No Active Plan
                </Badge>
              )}
            </div>
            {hasSubscription ? (
              <div className="text-4xl font-bold">
                {planPrice !== null ? `$${planPrice}` : "–"}
                <span className="text-lg text-gray-400">/month</span>
              </div>
            ) : (
              <div className="text-4xl font-bold text-gray-400">
                No active subscription
              </div>
            )}
          </div>
          <div className="text-right">
            <div className="text-sm text-gray-400">Next billing date</div>
            <div className="text-lg font-medium">
              {nextBilling ? formatDate(nextBilling) : "N/A"}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <Button variant="outline" className="gap-2" onClick={() => setShowPaymentModal(true)}>
            <CreditCard className="w-4 h-4" />
            Update Payment Method
          </Button>
          <Button variant="outline" className="gap-2" onClick={() => setShowSubscriptionModal(true)}>
            Manage Subscription
          </Button>
        </div>
      </Card3D>

      <Card3D className="p-6" glowColor="emerald" hoverEffect="lift">
        <h2 className="text-xl font-bold mb-6">Current Usage</h2>
        {usage.length > 0 ? (
          <div className="space-y-6">
            {usage.map((item, i) => (
              <motion.div
                key={item.name}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1 }}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium">{item.name}</span>
                  <span className="text-sm text-gray-400">
                    {item.unlimited
                      ? `${item.used.toLocaleString()} / Unlimited`
                      : `${item.used.toLocaleString()} / ${item.limit.toLocaleString()}`}
                  </span>
                </div>
                {!item.unlimited && (
                  <div className="h-3 rounded-full bg-white/5 overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(item.percentage, 100)}%` }}
                      transition={{ delay: i * 0.1, duration: 0.5 }}
                      className={cn(
                        "h-full rounded-full",
                        item.percentage > 100
                          ? "bg-red-500"
                          : item.percentage > 80
                          ? "bg-yellow-500"
                          : "bg-sky-500"
                      )}
                    />
                  </div>
                )}
                {item.percentage > 100 && (
                  <p className="text-xs text-red-400 mt-1">
                    Usage exceeded. Consider upgrading your plan.
                  </p>
                )}
              </motion.div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8 text-gray-400">
            <div className="text-3xl font-bold mb-1">–</div>
            <p className="text-sm">Usage data is not available for this workspace.</p>
          </div>
        )}
      </Card3D>

      <Card3D className="p-6" glowColor="indigo" hoverEffect="lift">
        <h2 className="text-xl font-bold mb-6">Payment Method</h2>
        <div className="flex items-center gap-4 p-4 rounded-xl bg-white/5">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center">
            <CreditCard className="w-6 h-6 text-white" />
          </div>
          <div className="flex-1">
            <div className="font-medium">No payment method on file</div>
            <div className="text-sm text-gray-400">Payment method management is not available yet</div>
          </div>
          <Button variant="outline" size="sm" onClick={() => setShowPaymentModal(true)}>Details</Button>
        </div>
      </Card3D>

      <Card3D className="p-6" glowColor="blue" hoverEffect="lift">
        <h2 className="text-xl font-bold mb-6">Billing History</h2>
        {invoices.length > 0 ? (
          <div className="space-y-2">
            {invoices.map((invoice, i) => (
              <motion.div
                key={invoice.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className="flex items-center justify-between p-4 rounded-xl hover:bg-white/5 transition-colors"
              >
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center">
                    <Receipt className="w-5 h-5 text-gray-400" />
                  </div>
                  <div>
                    <div className="font-medium">{invoice.invoice_number}</div>
                    <div className="text-sm text-gray-400">{formatDate(invoice.created_at)}</div>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className="font-medium">
                    {invoice.total !== null ? `$${invoice.total.toFixed(2)}` : "–"}
                  </span>
                  <Badge className={cn(
                    "bg-green-500/10 text-green-400 border-green-500/20",
                    invoice.status === "pending" && "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
                    invoice.status === "failed" && "bg-red-500/10 text-red-400 border-red-500/20"
                  )}>
                    {invoice.status}
                  </Badge>
                  <Button variant="ghost" size="sm" onClick={() => handleDownloadInvoice(invoice)}>
                    <Download className="w-4 h-4" />
                  </Button>
                </div>
              </motion.div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8 text-gray-400">
            <Receipt className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <p>No invoices yet</p>
          </div>
        )}
      </Card3D>

      <Modal isOpen={showSubscriptionModal} onClose={() => setShowSubscriptionModal(false)} size="xl">
        <ModalHeader>
          <ModalTitle>Choose a plan</ModalTitle>
        </ModalHeader>
        <ModalContent>
          {plans.length === 0 ? (
            <p className="text-slate-400 text-sm">No plans available. Ask your administrator to configure pricing plans.</p>
          ) : (
            <div className="grid md:grid-cols-3 gap-4">
              {plans.map((plan) => {
                const planPrice = toFiniteNumber(plan.price_monthly ?? plan.price);
                return (
                  <Card3D
                    key={plan.id || plan.name}
                    className={cn(
                      "p-5",
                      plan.popular ? "border-sky-500/40" : ""
                    )}
                    glowColor={plan.popular ? "emerald" : "blue"}
                    hoverEffect="lift"
                  >
                    {plan.popular && (
                      <Badge className="mb-2 bg-sky-500/15 text-sky-300 border-sky-500/30">Popular</Badge>
                    )}
                    <h3 className="font-bold text-lg text-white">{plan.name}</h3>
                    <div className="text-3xl font-bold my-2 text-white">
                      {planPrice !== null ? `$${planPrice}` : "–"}
                      <span className="text-sm text-slate-400 font-normal">/mo</span>
                    </div>
                    <ul className="text-sm text-slate-300 space-y-1.5 mb-4">
                      {(plan.features || []).slice(0, 5).map((f) => (
                        <li key={f} className="flex items-start gap-2">
                          <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                          {f}
                        </li>
                      ))}
                    </ul>
                    <Button
                      className="w-full"
                      variant={plan.popular ? "default" : "outline"}
                      disabled={subscribing}
                      onClick={() => handleSubscribe(plan)}
                    >
                      {subscribing ? <Loader2 className="w-4 h-4 animate-spin" /> : "Subscribe"}
                    </Button>
                  </Card3D>
                );
              })}
            </div>
          )}
        </ModalContent>
      </Modal>

      <Modal isOpen={showPaymentModal} onClose={() => setShowPaymentModal(false)} size="sm">
        <ModalHeader>
          <ModalTitle>Payment method</ModalTitle>
        </ModalHeader>
        <ModalContent className="space-y-3">
          <p className="text-sm text-slate-400">
            Payment method management is not available yet. Card details are never collected or
            stored in this app.
          </p>
        </ModalContent>
        <ModalFooter>
          <Button variant="outline" onClick={() => setShowPaymentModal(false)}>Close</Button>
        </ModalFooter>
      </Modal>
    </div>
  );
}