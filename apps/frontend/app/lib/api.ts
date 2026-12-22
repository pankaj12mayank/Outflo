import axios from "axios";
import { toast } from "@/app/components/toast/toast-store";
import {
  isPublicApiRequest,
  isSystemOwnerApiRequest,
  pickAuthToken,
  syncAccessTokenCookie,
} from "@/app/lib/api-auth";
import {
  clearOfflineSyncStorage,
  enqueueOfflineMutation,
  isCacheableGetUrl,
  isQueueableMutationUrl,
  loadCachedGet,
  saveCachedGet,
} from "@/app/lib/offline-sync";
import { queryClient } from "@/app/lib/query-client";

const USE_INTERNAL_PROXY = process.env.NEXT_PUBLIC_USE_INTERNAL_PROXY === "1";

const API_BASE_URL = USE_INTERNAL_PROXY
  ? typeof window !== "undefined"
    ? ""
    : process.env.OUTFLO_INTERNAL_API_URL || "http://127.0.0.1:8000"
  : process.env.NEXT_PUBLIC_API_URL ||
    (typeof window !== "undefined"
      ? `${window.location.protocol}//${window.location.hostname}:8000`
      : "http://127.0.0.1:8000");

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

/**
 * Single-flight refresh: concurrent 401s share one refresh request instead of
 * racing each other (refresh tokens rotate, so parallel refreshes would fail).
 */
let orgRefreshPromise: Promise<string | null> | null = null;
let systemOwnerRefreshPromise: Promise<string | null> | null = null;

function isPublicPage(path: string): boolean {
  return (
    path === "/" ||
    path.startsWith("/landing") ||
    path.startsWith("/login") ||
    path.startsWith("/register") ||
    path.startsWith("/forgot-password") ||
    path.startsWith("/reset-password")
  );
}

function clearStoredOrgSession(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem("access_token");
  localStorage.removeItem("refresh_token");
  localStorage.removeItem("outflo_cached_user_v1");
  clearOfflineSyncStorage();
  syncAccessTokenCookie(null);
  queryClient.clear();
}

function refreshOrgAccessToken(): Promise<string | null> {
  if (!orgRefreshPromise) {
    orgRefreshPromise = (async () => {
      const refreshToken = localStorage.getItem("refresh_token");
      if (!refreshToken) return null;
      try {
        const response = await axios.post(
          `${API_BASE_URL}/api/v1/auth/refresh`,
          { refresh_token: refreshToken },
          { skipAuthRefresh: true } as any
        );
        const { access_token, refresh_token } = response.data;
        localStorage.setItem("access_token", access_token);
        localStorage.setItem("refresh_token", refresh_token);
        api.defaults.headers.common["Authorization"] = `Bearer ${access_token}`;
        syncAccessTokenCookie(access_token);
        return access_token as string;
      } catch (refreshError) {
        clearStoredOrgSession();
        if (typeof window !== "undefined" && !isPublicPage(window.location.pathname)) {
          toast.error("Session expired", "Please log in again");
        }
        throw refreshError;
      }
    })().finally(() => {
      orgRefreshPromise = null;
    });
  }
  return orgRefreshPromise;
}

function refreshSystemOwnerAccessToken(): Promise<string | null> {
  if (!systemOwnerRefreshPromise) {
    systemOwnerRefreshPromise = (async () => {
      const refreshToken = localStorage.getItem("system_owner_refresh_token");
      if (!refreshToken) return null;
      try {
        const response = await axios.post(
          `${API_BASE_URL}/api/v1/system-owner-auth/refresh`,
          { refresh_token: refreshToken },
          { skipAuthRefresh: true } as any
        );
        const { access_token, refresh_token } = response.data;
        localStorage.setItem("system_owner_token", access_token);
        localStorage.setItem("system_owner_refresh_token", refresh_token);
        return access_token as string;
      } catch (refreshError) {
        localStorage.removeItem("system_owner_token");
        localStorage.removeItem("system_owner_refresh_token");
        localStorage.removeItem("outflo_cached_so_v1");
        queryClient.clear();
        toast.error("Session expired", "Please log in again");
        throw refreshError;
      }
    })().finally(() => {
      systemOwnerRefreshPromise = null;
    });
  }
  return systemOwnerRefreshPromise;
}

api.interceptors.request.use(
  (config) => {
    if (typeof window === "undefined") {
      return config;
    }
    const requestUrl = `${config.url || ""}`;
    const token = pickAuthToken(requestUrl);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("outflo-server-reachable"));
    }
    const method = (response.config?.method || "get").toLowerCase();
    const requestUrl = `${response.config?.url || ""}`;
    if (method === "get" && response.status >= 200 && response.status < 300 && isCacheableGetUrl(requestUrl)) {
      saveCachedGet(requestUrl, response.config?.params, response.data);
    }
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    if (!error.response) {
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("outflo-server-unreachable"));
      }
      const requestUrl = `${error.config?.url || ""}`;
      const method = (error.config?.method || "get").toLowerCase();
      const isReplay = Boolean(error.config?.headers?.["X-Outflo-Offline-Replay"]);

      if (method === "get" && isCacheableGetUrl(requestUrl)) {
        const cached = loadCachedGet(requestUrl, error.config?.params);
        if (cached) {
          return {
            data: cached.data,
            status: 200,
            statusText: "OK (Offline Cache)",
            headers: { "x-outflo-offline-cache": "1" },
            config: error.config,
          };
        }
      }

      if (!isReplay && ["post", "put", "patch", "delete"].includes(method) && isQueueableMutationUrl(requestUrl)) {
        const queued = enqueueOfflineMutation(error.config);
        let parsedBody: any = {};
        if (typeof queued.data === "object" && queued.data !== null) {
          parsedBody = queued.data;
        }
        toast.info("Saved offline", `${queued.label} queued for automatic sync.`);
        return {
          data: {
            ...parsedBody,
            id: parsedBody.id || queued.id,
            offline_queued: true,
          },
          status: 202,
          statusText: "Accepted (Offline Queue)",
          headers: { "x-outflo-offline-queued": "1" },
          config: error.config,
        };
      }

      const skipToast = Boolean((error.config as any)?.skipGlobalErrorToast) || isPublicApiRequest(requestUrl);
      if (!skipToast && typeof window !== "undefined" && !window.location.pathname.includes("/login")) {
        toast.error("Server unreachable", "Working from local cache — start server or check connection.");
      }
      return Promise.reject(error);
    }

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      const requestUrl = `${originalRequest.url || ""}`;
      const isSystemOwnerRoute = isSystemOwnerApiRequest(requestUrl);

      const isAuthRoute = requestUrl.includes("/auth/login") || requestUrl.includes("/auth/register");

      if (isAuthRoute) {
        return Promise.reject(error);
      }

      const accessToken = isSystemOwnerRoute
        ? await refreshSystemOwnerAccessToken()
        : await refreshOrgAccessToken();

      if (accessToken) {
        if (originalRequest.headers) {
          originalRequest.headers["Authorization"] = `Bearer ${accessToken}`;
        }
        return api(originalRequest);
      }
    }

    if (error.response?.status === 500) {
      toast.error("Server error", "Something went wrong. Please try again.");
    }

    if (error.response?.status === 403) {
      const requestUrl = `${error.config?.url || ""}`;
      const onSoConsole =
        typeof window !== "undefined" &&
        (window.location.pathname.startsWith("/system-owner") ||
          isSystemOwnerApiRequest(requestUrl));
      toast.error(
        onSoConsole ? "Session mismatch" : "Access denied",
        onSoConsole
          ? "Log out, then sign in again as system owner (admin@outflo.com)."
          : "You don't have permission for this action."
      );
    }

    if (error.response?.status === 404) {
      toast.error("Not found", "The requested resource doesn't exist.");
    }

    if (error.response?.data?.detail) {
      const msg = error.response.data.detail;
      if (typeof msg === "string") {
        toast.error(msg);
      }
    }

    return Promise.reject(error);
  }
);

export default api;

export const authAPI = {
  login: (email: string, password: string) =>
    api.post("/api/v1/auth/login", { email, password }),
  register: (data: { email: string; password: string; full_name: string; organization_name: string }) =>
    api.post("/api/v1/auth/register", data),
  logout: () => api.post("/api/v1/auth/logout"),
  refresh: (refreshToken: string) =>
    api.post("/api/v1/auth/refresh", { refresh_token: refreshToken }),
  me: () => api.get("/api/v1/auth/me"),
  changePassword: (currentPassword: string, newPassword: string) =>
    api.post("/api/v1/auth/change-password", { current_password: currentPassword, new_password: newPassword }),
  forgotPassword: (email: string) =>
    api.post("/api/v1/auth/forgot-password", { email }),
  resetPassword: (token: string, newPassword: string) =>
    api.post("/api/v1/auth/reset-password", { token, new_password: newPassword }),
  requestMagicLink: (email: string) =>
    api.post("/api/v1/auth/magic-link", { email }),
  verifyMagicLink: (token: string) =>
    api.post("/api/v1/auth/magic-link/verify", { token }),
  verifyEmail: (token: string) =>
    api.post("/api/v1/auth/verify-email", { token }),
};

export const settingsAPI = {
  get: () => api.get("/api/v1/settings/me"),
  updateProfile: (data: Record<string, unknown>) => api.patch("/api/v1/settings/profile", data),
  updateOrganization: (data: Record<string, unknown>) =>
    api.patch("/api/v1/settings/organization", data),
  updateNotifications: (data: Record<string, boolean>) =>
    api.patch("/api/v1/settings/notifications", data),
};

export const billingAPI = {
  subscriptions: () => api.get("/api/v1/billing/subscriptions"),
  invoices: () => api.get("/api/v1/billing/invoices"),
  createSubscription: (data: Record<string, unknown>) =>
    api.post("/api/v1/billing/subscriptions", data),
  landingPlans: () => api.get("/api/v1/plans/landing"),
};

export const leadsAPI = {
  list: (params?: { page?: number; limit?: number; search?: string; status?: string }) =>
    api.get("/api/v1/leads/", { params }),
  get: (id: string) => api.get(`/api/v1/leads/${id}`),
  create: (data: any) => api.post("/api/v1/leads/", data),
  update: (id: string, data: any) => api.patch(`/api/v1/leads/${id}`, data),
  delete: (id: string) => api.delete(`/api/v1/leads/${id}`),
  stats: () => api.get("/api/v1/leads/stats"),
  verify: (id: string) => api.post(`/api/v1/leads/${id}/verify`),
  deduplicate: (ids?: string[]) => api.post("/api/v1/leads/deduplicate", { ids: ids ?? [] }),
  bulkDelete: (ids: string[]) => api.post("/api/v1/leads/bulk-delete", { ids }),
  enrich: (id: string) => api.post(`/api/v1/leads/${id}/enrich`),
  bulkEnrich: (ids: string[]) => api.post("/api/v1/leads/bulk-enrich", { ids }),
  recalculateScores: () => api.post("/api/v1/leads/recalculate-scores"),
  export: (params?: { format?: string }) =>
    api.get("/api/v1/leads/export", { params, responseType: "blob" }),
  import: (formData: FormData) =>
    api.post("/api/v1/leads/import", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    }),
};

export const campaignsAPI = {
  list: (params?: { page?: number; limit?: number; status?: string }) =>
    api.get("/api/v1/campaigns/", { params }),
  get: (id: string) => api.get(`/api/v1/campaigns/${id}`),
  create: (data: any) => api.post("/api/v1/campaigns/", data),
  update: (id: string, data: any) => api.patch(`/api/v1/campaigns/${id}`, data),
  delete: (id: string) => api.delete(`/api/v1/campaigns/${id}`),
  launch: (id: string) => api.post(`/api/v1/campaigns/${id}/launch`),
  pause: (id: string) => api.post(`/api/v1/campaigns/${id}/pause`),
  stats: (id: string) => api.get(`/api/v1/campaigns/${id}/stats`),
};

export const sequencesAPI = {
  list: (params?: { page?: number; limit?: number }) =>
    api.get("/api/v1/sequences/", { params }),
  get: (id: string) => api.get(`/api/v1/sequences/${id}`),
  create: (data: any) => api.post("/api/v1/sequences/", data),
  update: (id: string, data: any) => api.patch(`/api/v1/sequences/${id}`, data),
  delete: (id: string) => api.delete(`/api/v1/sequences/${id}`),
  duplicate: (id: string) => api.post(`/api/v1/sequences/${id}/duplicate`),
};

export const emailsAPI = {
  list: (params?: { campaign_id?: string; lead_id?: string; page?: number; limit?: number }) =>
    api.get("/api/v1/emails/", { params }),
  inbox: (params?: { page?: number; limit?: number }) =>
    api.get("/api/v1/emails/inbox", { params }),
  get: (id: string) => api.get(`/api/v1/emails/${id}`),
  getThread: (leadId: string) => api.get(`/api/v1/emails/thread/${leadId}`),
  send: (data: { to: string; subject: string; body: string; lead_id?: string; in_reply_to?: string; mode?: "compose" | "reply" | "forward" }) =>
    api.post("/api/v1/emails/send", data),
  update: (id: string, data: { read?: boolean; starred?: boolean; folder?: string; archived?: boolean }) =>
    api.patch(`/api/v1/emails/${id}`, data),
  delete: (id: string) => api.delete(`/api/v1/emails/${id}`),
  track: (id: string) => api.post(`/api/v1/emails/${id}/track`),
};

export const meetingsAPI = {
  list: (params?: { status?: string }) => api.get("/api/v1/meetings", { params }),
  get: (id: string) => api.get(`/api/v1/meetings/${id}`),
  create: (data: Record<string, unknown>) => api.post("/api/v1/meetings", data),
  cancel: (id: string) => api.delete(`/api/v1/meetings/${id}`),
};

export const teamAPI = {
  list: () => api.get("/api/v1/team/members"),
  listInvitations: () => api.get("/api/v1/team/invitations"),
  invite: (email: string, role: string) =>
    api.post("/api/v1/team/invitations", { email, role }),
  updateMember: (id: string, data: { role?: string; status?: string }) =>
    api.patch(`/api/v1/team/members/${id}`, data),
  removeMember: (id: string) => api.delete(`/api/v1/team/members/${id}`),
  resendInvite: (inviteId: string) =>
    api.post(`/api/v1/team/invitations/${inviteId}/resend`),
  cancelInvite: (inviteId: string) =>
    api.delete(`/api/v1/team/invitations/${inviteId}`),
};

export const analyticsAPI = {
  getOverview: (params?: { preset?: string; start_date?: string; end_date?: string }) =>
    api.get("/api/v1/analytics/overview", { params }),
  getLeads: (params?: { preset?: string; start_date?: string; end_date?: string; source?: string }) =>
    api.get("/api/v1/analytics/leads", { params }),
  getCampaigns: (params?: { preset?: string; start_date?: string; end_date?: string; campaign_id?: string | number }) =>
    api.get("/api/v1/analytics/campaigns", { params }),
  getSales: (params?: { preset?: string; start_date?: string; end_date?: string }) =>
    api.get("/api/v1/analytics/sales", { params }),
  getAI: (params?: { preset?: string; start_date?: string; end_date?: string }) =>
    api.get("/api/v1/analytics/ai", { params }),
  getSystem: (params?: { preset?: string; start_date?: string; end_date?: string }) =>
    api.get("/api/v1/analytics/system", { params }),
  getExecutiveSummary: (params?: { preset?: string }) =>
    api.get("/api/v1/analytics/executive-summary", { params }),
  getActivityFeed: (params?: { limit?: number }) =>
    api.get("/api/v1/analytics/activity-feed", { params }),
  getQuickStats: () =>
    api.get("/api/v1/analytics/quick-stats").then((r: any) => r.data),
  getDashboard: (params?: { dashboard_type?: string }) =>
    api.get("/api/v1/analytics/dashboard", { params }),
  exportReport: (data: { report_type: string; format: string; filters: any; columns?: string[] }) =>
    api.post("/api/v1/analytics/export", data),
  listSavedReports: () =>
    api.get("/api/v1/analytics/saved-reports").then((r: any) => r.data),
  saveReport: (data: { name: string; report_type: string; filters: any; date_range: any }) =>
    api.post("/api/v1/analytics/saved-reports", data),
};

export const notificationsAPI = {
  list: (params?: { is_read?: boolean; type?: string; page?: number; limit?: number }) =>
    api.get("/api/v1/notifications/", { params }).then((r) => r.data),
  getCounts: () =>
    api.get("/api/v1/notifications/counts").then((r) => r.data),
  create: (data: any) =>
    api.post("/api/v1/notifications/", data).then((r) => r.data),
  update: (id: string, data: any) =>
    api.patch(`/api/v1/notifications/${id}`, data).then((r) => r.data),
  markRead: (id: string) =>
    api.post(`/api/v1/notifications/${id}/read`).then((r) => r.data),
  markAllRead: () =>
    api.post("/api/v1/notifications/read-all").then((r) => r.data),
  delete: (id: string) =>
    api.delete(`/api/v1/notifications/${id}`).then((r) => r.data),
  getPreferences: () =>
    api.get("/api/v1/notifications/preferences").then((r) => r.data),
  updatePreferences: (data: any) =>
    api.post("/api/v1/notifications/preferences", data).then((r) => r.data),
  poll: (data: { resources: any[] }, params?: { since?: string }) =>
    api.post("/api/v1/notifications/polling/", data, { params }).then((r) => r.data),
  pollNotifications: (params?: { since?: string }) =>
    api.get("/api/v1/notifications/polling/notifications", { params }).then((r) => r.data),
  pollCampaigns: (params?: { since?: string }) =>
    api.get("/api/v1/notifications/polling/campaigns", { params }).then((r) => r.data),
  pollJobs: (params?: { since?: string }) =>
    api.get("/api/v1/notifications/polling/jobs", { params }).then((r) => r.data),
  listEmailLogs: (params?: { limit?: number }) =>
    api.get("/api/v1/notifications/email-logs", { params }).then((r) => r.data),
  retryEmailLog: (logId: string) =>
    api.post(`/api/v1/notifications/email-logs/${logId}/retry`).then((r) => r.data),
};

export const emailTemplatesAPI = {
  list: (params?: { template_type?: string; page?: number; limit?: number }) =>
    api.get("/api/v1/email-templates/", { params }).then((r) => r.data),
  create: (data: any) =>
    api.post("/api/v1/email-templates/", data).then((r) => r.data),
  get: (id: string) =>
    api.get(`/api/v1/email-templates/${id}`).then((r) => r.data),
  update: (id: string, data: any) =>
    api.patch(`/api/v1/email-templates/${id}`, data).then((r) => r.data),
  delete: (id: string) =>
    api.delete(`/api/v1/email-templates/${id}`).then((r) => r.data),
};

export const aiAPI = {
  personalize: (data: { lead_id: string; template?: string; goal?: string; sender_context?: string; generate_subject?: boolean; generate_cta?: boolean }) =>
    api.post("/api/v1/ai/personalize", data),
  generate: (data: { type: string; context: any; model?: string; temperature?: number; max_tokens?: number }) =>
    api.post("/api/v1/ai/generate", data),
  enrich: (data: { email: string; company?: string }) =>
    api.post("/api/v1/ai/enrich", data),
  analyzeReply: (data: { email_id?: string; sender: string; subject: string; body: string }) =>
    api.post("/api/v1/ai/analyze-reply", data),
  getStatus: () => api.get("/api/v1/ai/status"),
  getModels: () => api.get("/api/v1/ai/models"),
  listPrompts: (params?: { category?: string }) =>
    api.get("/api/v1/ai/prompts", { params }),
  createPrompt: (data: any) =>
    api.post("/api/v1/ai/prompts", data),
  updatePrompt: (id: string | number, data: any) =>
    api.patch(`/api/v1/ai/prompts/${id}`, data),
  deletePrompt: (id: string | number) =>
    api.delete(`/api/v1/ai/prompts/${id}`),
  getSettings: () =>
    api.get("/api/v1/ai/settings"),
  updateSettings: (data: any) =>
    api.patch("/api/v1/ai/settings", data),
  getUsage: (params?: { start_date?: string; end_date?: string; model?: string; feature?: string; limit?: number; offset?: number }) =>
    api.get("/api/v1/ai/usage", { params }),
  analyzeWebsite: (data: { website_url: string; content?: string }) =>
    api.post("/api/v1/ai/website/analyze", data),

  // AI Providers
  listProviders: () => api.get("/api/v1/ai/providers"),
  createProvider: (data: any) => api.post("/api/v1/ai/providers", data),
  updateProvider: (id: string, data: any) => api.patch(`/api/v1/ai/providers/${id}`, data),
  deleteProvider: (id: string) => api.delete(`/api/v1/ai/providers/${id}`),
  testProvider: (data: any) => api.post("/api/v1/ai/providers/test", data),
  fetchModels: (data: {
    provider_id?: string;
    provider_type?: string;
    base_url?: string;
    api_key?: string;
  }) => api.post("/api/v1/ai/providers/fetch-models", data),
  fetchProviderModels: (id: string) => api.post(`/api/v1/ai/providers/${id}/models`),
};

export const scrapingAPI = {
  googleMapsSearch: (data: { keyword: string; location?: string; limit?: number }) =>
    api.post("/api/v1/scraping/google-maps/search", data),
  googleMapsCrawl: (data: { url: string }) =>
    api.post("/api/v1/scraping/google-maps/crawl", data),
  crawlWebsite: (data: { url: string; crawl_contact_pages?: boolean }) =>
    api.post("/api/v1/scraping/website/crawl", data),
  crawlWebsiteSync: (data: { url: string }) =>
    api.post("/api/v1/scraping/website/crawl/sync", data),
  enrichLinkedIn: (data: { linkedin_url: string }) =>
    api.post("/api/v1/scraping/linkedin/enrich", data),
  enrichLinkedInSync: (data: { linkedin_url: string }) =>
    api.post("/api/v1/scraping/linkedin/enrich/sync", data),
  parseCSV: (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return api.post("/api/v1/scraping/csv/parse", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },
  importCSV: (file: File, mappings: any[], options: any) => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("mappings", JSON.stringify(mappings));
    formData.append("options", JSON.stringify(options));
    return api.post("/api/v1/scraping/csv/import", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },
  listJobs: (params?: { status?: string; limit?: number }) =>
    api.get("/api/v1/scraping/jobs", { params }),
  getJob: (jobId: string) =>
    api.get(`/api/v1/scraping/jobs/${jobId}`),
  cancelJob: (jobId: string) =>
    api.post(`/api/v1/scraping/jobs/${jobId}/cancel`),
  retryJob: (jobId: string) =>
    api.post(`/api/v1/scraping/jobs/${jobId}/retry`),
  getJobResults: (jobId: string, params?: { skip?: number; limit?: number }) =>
    api.get(`/api/v1/scraping/jobs/${jobId}/results`, { params }),
  bulkEnrich: (data: { lead_ids: number[]; enrich_websites?: boolean }) =>
    api.post("/api/v1/scraping/bulk/enrich", data),
  deleteJob: (jobId: string) =>
    api.delete(`/api/v1/scraping/jobs/${jobId}`),
  getStats: () =>
    api.get("/api/v1/scraping/stats"),
};

export const automationAPI = {
  getOverview: () => api.get("/api/v1/automation/overview"),
  listRuns: (limit = 25) => api.get("/api/v1/automation/runs", { params: { limit } }),
  launchAutopilot: (data: {
    name?: string;
    goal?: string;
    source_type?: string;
    url?: string;
    query?: string;
    location?: string;
    limit?: number;
    lead_ids?: string[];
    auto_enrich?: boolean;
    auto_personalize?: boolean;
    auto_launch?: boolean;
  }) => api.post("/api/v1/automation/autopilot", data),
  toggleRun: (runId: string) => api.post(`/api/v1/automation/runs/${runId}/toggle`),
};

export { api };