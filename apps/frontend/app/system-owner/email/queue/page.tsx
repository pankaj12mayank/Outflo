"use client";

import { useState, useEffect, useCallback } from "react";
import api from "@/app/lib/api";
import { toast } from "@/app/components/toast";
import { SoPageLayout } from "@/app/system-owner/components/SoPageLayout";
import {
  SoBadge,
  SoButton,
  SoCard,
  SoEmptyState,
  SoSectionHeader,
  SoSpinner,
  SoStatCard,
} from "@/app/system-owner/components/so-ui";
import { getAuthHeaders } from "@/app/lib/auth";
import { Clock, RefreshCw, Play, XCircle, ListOrdered, Send } from "lucide-react";

type QueueEmail = {
  id?: string;
  _id?: string;
  to_email?: string;
  subject?: string;
  priority?: number;
  error_message?: string;
  retry_count?: number;
  max_retries?: number;
};

export default function EmailQueuePage() {
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState<QueueEmail[]>([]);
  const [failed, setFailed] = useState<QueueEmail[]>([]);
  const [processing, setProcessing] = useState(false);
  const [retrying, setRetrying] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [pendingRes, failedRes] = await Promise.all([
        api.get("/api/v1/email-engine/queue/pending", { headers: getAuthHeaders() }),
        api.get("/api/v1/email-engine/queue/failed", { headers: getAuthHeaders() }),
      ]);
      setPending(pendingRes.data?.emails || []);
      setFailed(failedRes.data?.emails || []);
    } catch {
      toast.error("Failed to load queue");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const processQueue = async () => {
    setProcessing(true);
    try {
      const res = await api.post(
        "/api/v1/email-engine/queue/process",
        {},
        { headers: getAuthHeaders() }
      );
      toast.success(`Processed ${res.data?.processed || 0} emails`);
      loadData();
    } catch {
      toast.error("Failed to process queue");
    } finally {
      setProcessing(false);
    }
  };

  const retryFailed = async () => {
    setRetrying(true);
    try {
      const res = await api.post(
        "/api/v1/email-engine/queue/retry-failed",
        {},
        { headers: getAuthHeaders() }
      );
      toast.success(`Retried ${res.data?.retried || 0} emails`);
      loadData();
    } catch {
      toast.error("Failed to retry emails");
    } finally {
      setRetrying(false);
    }
  };

  const priorityLabel = (priority?: number) =>
    priority === 1 ? "High" : priority === 10 ? "Low" : "Normal";

  return (
    <SoPageLayout
      title="Delivery Queue"
      icon={ListOrdered}
      description="Monitor pending messages and retry failed deliveries in the email queue."
      actions={
        <>
          <SoButton variant="secondary" onClick={loadData} disabled={loading}>
            <RefreshCw className={loading ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
            Refresh
          </SoButton>
          <SoButton
            variant="secondary"
            onClick={retryFailed}
            disabled={retrying || processing || failed.length === 0}
            loading={retrying}
          >
            {!retrying && <RefreshCw className="h-4 w-4" />}
            Retry failed
          </SoButton>
          <SoButton
            variant="primary"
            onClick={processQueue}
            disabled={processing || retrying || pending.length === 0}
            loading={processing}
          >
            {!processing && <Play className="h-4 w-4" />}
            Process queue
          </SoButton>
        </>
      }
    >
      {loading && pending.length === 0 && failed.length === 0 ? (
        <SoSpinner label="Loading queue" />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <SoStatCard
              label="Pending"
              value={pending.length}
              hint="Waiting to be sent"
              icon={Clock}
              tone={pending.length > 0 ? "amber" : "emerald"}
            />
            <SoStatCard
              label="Failed"
              value={failed.length}
              hint="Need retry or investigation"
              icon={XCircle}
              tone={failed.length > 0 ? "rose" : "emerald"}
            />
            <SoStatCard
              label="Total in queue"
              value={pending.length + failed.length}
              hint="Pending + failed"
              icon={Send}
              tone="sky"
            />
          </div>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <SoCard>
              <SoSectionHeader
                title={`Pending (${pending.length})`}
                description="Emails queued and ready for processing"
                icon={Clock}
              />
              {pending.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/[0.08] px-4 py-10 text-center text-sm text-slate-500">
                  No pending emails
                </div>
              ) : (
                <div className="max-h-[420px] space-y-2.5 overflow-y-auto pr-1">
                  {pending.slice(0, 20).map((item, index) => (
                    <div
                      key={item.id || item._id || index}
                      className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-white/[0.025] p-3.5"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-white">
                          {item.to_email || "Unknown recipient"}
                        </div>
                        <div className="truncate text-xs text-slate-500">{item.subject || "No subject"}</div>
                      </div>
                      <SoBadge tone={item.priority === 1 ? "rose" : item.priority === 10 ? "slate" : "amber"}>
                        {priorityLabel(item.priority)}
                      </SoBadge>
                    </div>
                  ))}
                </div>
              )}
            </SoCard>

            <SoCard>
              <SoSectionHeader
                title={`Failed (${failed.length})`}
                description="Deliveries that exhausted retries or errored"
                icon={XCircle}
              />
              {failed.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/[0.08] px-4 py-10 text-center text-sm text-slate-500">
                  No failed emails
                </div>
              ) : (
                <div className="max-h-[420px] space-y-2.5 overflow-y-auto pr-1">
                  {failed.slice(0, 20).map((item, index) => (
                    <div
                      key={item.id || item._id || index}
                      className="flex items-start justify-between gap-3 rounded-xl border border-rose-400/15 bg-rose-500/[0.04] p-3.5"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-white">
                          {item.to_email || "Unknown recipient"}
                        </div>
                        <div className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-rose-300/80">
                          {item.error_message || "Unknown delivery error"}
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] text-slate-500">
                        {item.retry_count ?? 0}/{item.max_retries ?? 0} retries
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </SoCard>
          </div>

          {pending.length === 0 && failed.length === 0 && (
            <SoEmptyState
              icon={ListOrdered}
              title="Queue is clear"
              description="No pending or failed emails right now. New messages will appear here as triggers fire."
            />
          )}
        </>
      )}
    </SoPageLayout>
  );
}
