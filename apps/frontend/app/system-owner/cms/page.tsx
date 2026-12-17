"use client";

import { useState, useEffect } from "react";
import api from "@/app/lib/api";
import { toast } from "@/app/components/toast";
import { getAuthHeaders } from "@/app/lib/auth";
import { SoPageLayout } from "@/app/system-owner/components/SoPageLayout";
import {
  SoButton,
  SoCard,
  SoEmptyState,
  SoErrorBanner,
  SoField,
  SoInput,
  SoSectionHeader,
  SoSpinner,
  SoSwitch,
  soButtonClass,
} from "@/app/system-owner/components/so-ui";
import {
  Save,
  Eye,
  Globe,
  Upload,
  ChevronRight,
  Monitor,
  Tablet,
  Smartphone,
  BarChart3,
  MessageCircle,
  PanelBottom,
  Palette,
} from "lucide-react";
import Link from "next/link";
import { cn } from "@/app/lib/utils";

interface LandingContent {
  branding?: { site_name: string; logo_url: string; favicon_url: string; tagline: string };
  hero?: Record<string, string>;
  features?: { icon: string; title: string; description: string; active: boolean }[];
  stats?: { value: string; label: string }[];
  faqs?: { question: string; answer: string; active: boolean }[];
  footer?: Partial<{ company: string; email: string; copyright: string }>;
}

const SECTIONS = [
  { id: "branding", label: "Branding", icon: Palette },
  { id: "hero", label: "Hero", icon: Monitor },
  { id: "features", label: "Features", icon: Tablet },
  { id: "stats", label: "Stats", icon: BarChart3 },
  { id: "faqs", label: "FAQs", icon: MessageCircle },
  { id: "footer", label: "Footer", icon: PanelBottom },
];

export default function LandingCmsPage() {
  const [content, setContent] = useState<LandingContent | null>(null);
  const [tab, setTab] = useState("branding");
  const [saving, setSaving] = useState(false);
  const [loadingError, setLoadingError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get("/api/v1/cms/landing/content", { headers: getAuthHeaders() })
      .then((r) => {
        const c = r.data?.content || {};
        if (!c.branding) c.branding = { site_name: "Outflo", logo_url: "", favicon_url: "", tagline: "" };
        if (!c.hero) {
          c.hero = {
            badge: "AI-Powered Outreach Platform",
            title: "Scale Your Outreach",
            subtitle: "Stop wasting time",
            cta: "Start Free Trial",
            ctaSecondary: "Watch Demo",
            trustText: "No credit card required",
          };
        }
        if (!c.features) c.features = [];
        if (!c.stats) c.stats = [];
        if (!c.faqs) c.faqs = [];
        if (!c.footer) {
          c.footer = {
            company: "Outflo Inc.",
            email: "hello@outflo.com",
            copyright: `© ${new Date().getFullYear()} Outflo. All rights reserved.`,
          };
        }
        setContent(c);
        setLoading(false);
      })
      .catch((err) => {
        console.error("CMS load error:", err);
        setLoadingError("Failed to load landing content");
        setLoading(false);
      });
  }, []);

  const saveSection = async () => {
    if (!content) return;
    setSaving(true);
    try {
      const sectionData = content[tab as keyof LandingContent];
      if (!sectionData) {
        toast.error("Invalid section");
        return;
      }
      await api.put(`/api/v1/cms/landing/content?section=${tab}`, sectionData, {
        headers: getAuthHeaders(),
      });
      toast.success("Saved", `${tab} section updated successfully`);
    } catch (err: unknown) {
      const errObj = err as { response?: { data?: { detail?: string } } };
      toast.error("Save failed", errObj.response?.data?.detail || "Could not save section");
    } finally {
      setSaving(false);
    }
  };

  const header = (
    <SoPageLayout
      title="Landing Page"
      icon={Globe}
      description="Manage the public landing page — branding, hero copy, features, stats, FAQs and footer."
    >
      <SoSpinner label="Loading landing content" />
    </SoPageLayout>
  );

  if (loading) return header;

  if (loadingError && !content) {
    return (
      <SoPageLayout
        title="Landing Page"
        icon={Globe}
        description="Manage the public landing page content."
      >
        <SoErrorBanner message={loadingError} onRetry={() => window.location.reload()} />
      </SoPageLayout>
    );
  }

  if (!content) return null;

  const currentSection = SECTIONS.find((s) => s.id === tab);

  return (
    <SoPageLayout
      title="Landing Page"
      icon={Globe}
      description="Manage the public landing page — branding, hero copy, features, stats, FAQs and footer."
      actions={
        <>
          <Link href="/landing" target="_blank" className={soButtonClass("secondary", "md")}>
            <Eye className="h-4 w-4" />
            Preview live page
          </Link>
          <SoButton variant="primary" onClick={saveSection} loading={saving}>
            {!saving && <Save className="h-4 w-4" />}
            {saving ? "Saving..." : "Save changes"}
          </SoButton>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[220px_minmax(0,1fr)]">
        <SoCard className="h-fit p-3">
          <h2 className="mb-2 px-2 pt-1 text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500">
            Sections
          </h2>
          <nav className="space-y-1">
            {SECTIONS.map((section) => {
              const Icon = section.icon;
              const active = tab === section.id;
              return (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => setTab(section.id)}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-[13px] font-medium transition-all duration-200",
                    active
                      ? "border-sky-400/25 bg-gradient-to-r from-[#2563eb]/25 to-[#059669]/15 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                      : "border-transparent text-slate-400 hover:translate-x-0.5 hover:bg-white/[0.04] hover:text-white"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{section.label}</span>
                  {active && <ChevronRight className="ml-auto h-3.5 w-3.5 text-sky-300" />}
                </button>
              );
            })}
          </nav>
        </SoCard>

        <div className="min-w-0 max-w-4xl">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold capitalize tracking-tight text-white">
                {currentSection?.label || tab} section
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Edit the content shown in this section on the public landing page.
              </p>
            </div>
          </div>

          <div className="space-y-5">
            {tab === "branding" && content.branding && (
              <>
                <SoCard>
                  <SoSectionHeader title="Brand identity" description="Site name and tagline" icon={Palette} />
                  <div className="space-y-4">
                    <Field
                      label="Site name"
                      value={content.branding.site_name}
                      onChange={(v) =>
                        setContent({ ...content, branding: { ...content.branding!, site_name: v } })
                      }
                    />
                    <Field
                      label="Tagline"
                      value={content.branding.tagline}
                      onChange={(v) =>
                        setContent({ ...content, branding: { ...content.branding!, tagline: v } })
                      }
                    />
                  </div>
                </SoCard>
                <SoCard>
                  <SoSectionHeader title="Brand assets" description="Logo and favicon images" icon={Upload} />
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <BrandingUpload
                      kind="logo"
                      label="Logo"
                      url={content.branding.logo_url}
                      onUploaded={(url) =>
                        setContent({ ...content, branding: { ...content.branding!, logo_url: url } })
                      }
                    />
                    <BrandingUpload
                      kind="favicon"
                      label="Favicon"
                      url={content.branding.favicon_url}
                      onUploaded={(url) =>
                        setContent({ ...content, branding: { ...content.branding!, favicon_url: url } })
                      }
                    />
                  </div>
                </SoCard>
              </>
            )}

            {tab === "hero" && (
              <SoCard>
                <SoSectionHeader title="Hero content" description="Headline and calls to action" icon={Monitor} />
                <div className="space-y-4">
                  {[
                    { key: "badge", label: "Badge text", placeholder: "AI-Powered Outreach Platform" },
                    { key: "title", label: "Headline", placeholder: "Scale Your Outreach" },
                    { key: "subtitle", label: "Subtitle", placeholder: "Stop wasting time on manual outreach..." },
                    { key: "cta", label: "Primary CTA", placeholder: "Start Free Trial" },
                    { key: "ctaSecondary", label: "Secondary CTA", placeholder: "Watch Demo" },
                    { key: "trustText", label: "Trust text", placeholder: "No credit card required" },
                  ].map((field) => (
                    <Field
                      key={field.key}
                      label={field.label}
                      value={content.hero?.[field.key] ?? ""}
                      onChange={(v) =>
                        setContent({ ...content, hero: { ...(content.hero ?? {}), [field.key]: v } })
                      }
                      placeholder={field.placeholder}
                    />
                  ))}
                </div>
              </SoCard>
            )}

            {tab === "features" && (
              <div className="space-y-4">
                <div className="text-xs text-slate-500">
                  <span className="font-mono text-slate-300">{content.features?.length || 0}</span> feature cards
                  configured.
                </div>
                {content.features?.length === 0 && (
                  <SoEmptyState
                    icon={Tablet}
                    title="No features yet"
                    description="Feature cards saved in the landing content will appear here."
                  />
                )}
                {content.features?.map((f, i) => (
                  <SoCard key={i}>
                    <div className="mb-4 flex items-center justify-between gap-3">
                      <span className="text-xs font-mono font-semibold uppercase tracking-wider text-sky-300">
                        Feature {i + 1}
                      </span>
                      <div className="flex items-center gap-2.5">
                        <span className="text-xs text-slate-400">Active</span>
                        <SoSwitch
                          checked={f.active}
                          label={`Feature ${i + 1} active`}
                          onChange={(checked) => {
                            const features = [...(content.features ?? [])];
                            features[i] = { ...f, active: checked };
                            setContent({ ...content, features });
                          }}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <Field
                        label="Icon name"
                        value={f.icon}
                        placeholder="Bot, Target, TrendingUp..."
                        onChange={(v) => {
                          const features = [...(content.features ?? [])];
                          features[i] = { ...f, icon: v };
                          setContent({ ...content, features });
                        }}
                      />
                      <Field
                        label="Title"
                        value={f.title}
                        onChange={(v) => {
                          const features = [...(content.features ?? [])];
                          features[i] = { ...f, title: v };
                          setContent({ ...content, features });
                        }}
                      />
                    </div>
                    <div className="mt-4">
                      <Field
                        label="Description"
                        value={f.description}
                        onChange={(v) => {
                          const features = [...(content.features ?? [])];
                          features[i] = { ...f, description: v };
                          setContent({ ...content, features });
                        }}
                      />
                    </div>
                  </SoCard>
                ))}
              </div>
            )}

            {tab === "stats" && (
              <SoCard>
                <SoSectionHeader title="Statistics display" description="Numbers highlighted on the landing page" icon={BarChart3} />
                {content.stats?.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-white/[0.08] px-4 py-10 text-center text-sm text-slate-500">
                    No stats configured.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {content.stats?.map((s, i) => (
                      <div key={i} className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
                        <div className="mb-3 text-xs font-mono font-semibold uppercase tracking-wider text-sky-300">
                          Stat {i + 1}
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <Field
                            label="Value"
                            value={s.value}
                            placeholder="10M+"
                            onChange={(v) => {
                              const stats = [...(content.stats ?? [])];
                              stats[i] = { ...s, value: v };
                              setContent({ ...content, stats });
                            }}
                          />
                          <Field
                            label="Label"
                            value={s.label}
                            placeholder="Emails Sent"
                            onChange={(v) => {
                              const stats = [...(content.stats ?? [])];
                              stats[i] = { ...s, label: v };
                              setContent({ ...content, stats });
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </SoCard>
            )}

            {tab === "faqs" && (
              <div className="space-y-4">
                <div className="text-xs text-slate-500">
                  <span className="font-mono text-slate-300">{content.faqs?.length || 0}</span> FAQ entries configured.
                </div>
                {content.faqs?.length === 0 && (
                  <SoEmptyState
                    icon={MessageCircle}
                    title="No FAQs yet"
                    description="FAQ entries saved in the landing content will appear here."
                  />
                )}
                {content.faqs?.map((f, i) => (
                  <SoCard key={i}>
                    <div className="mb-4 flex items-center justify-between gap-3">
                      <span className="text-xs font-mono font-semibold uppercase tracking-wider text-sky-300">
                        FAQ {i + 1}
                      </span>
                      <div className="flex items-center gap-2.5">
                        <span className="text-xs text-slate-400">Active</span>
                        <SoSwitch
                          checked={f.active}
                          label={`FAQ ${i + 1} active`}
                          onChange={(checked) => {
                            const faqs = [...(content.faqs ?? [])];
                            faqs[i] = { ...f, active: checked };
                            setContent({ ...content, faqs });
                          }}
                        />
                      </div>
                    </div>
                    <div className="space-y-4">
                      <Field
                        label="Question"
                        value={f.question}
                        onChange={(v) => {
                          const faqs = [...(content.faqs ?? [])];
                          faqs[i] = { ...f, question: v };
                          setContent({ ...content, faqs });
                        }}
                      />
                      <Field
                        label="Answer"
                        value={f.answer}
                        onChange={(v) => {
                          const faqs = [...(content.faqs ?? [])];
                          faqs[i] = { ...f, answer: v };
                          setContent({ ...content, faqs });
                        }}
                      />
                    </div>
                  </SoCard>
                ))}
              </div>
            )}

            {tab === "footer" && (
              <SoCard>
                <SoSectionHeader title="Footer information" description="Company details shown in the footer" icon={PanelBottom} />
                <div className="space-y-4">
                  <Field
                    label="Company name"
                    value={content.footer?.company || ""}
                    onChange={(v) => setContent({ ...content, footer: { ...content.footer, company: v } })}
                  />
                  <Field
                    label="Contact email"
                    value={content.footer?.email || ""}
                    onChange={(v) => setContent({ ...content, footer: { ...content.footer, email: v } })}
                  />
                  <Field
                    label="Copyright text"
                    value={content.footer?.copyright || ""}
                    onChange={(v) => setContent({ ...content, footer: { ...content.footer, copyright: v } })}
                  />
                </div>
              </SoCard>
            )}
          </div>
        </div>
      </div>
    </SoPageLayout>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <SoField label={label}>
      <SoInput value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </SoField>
  );
}

function assetUrl(path: string) {
  if (!path) return "";
  if (path.startsWith("http")) return path;
  if (process.env.NEXT_PUBLIC_USE_INTERNAL_PROXY === "1") return path;
  const base = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
  return `${base.replace(/\/$/, "")}${path}`;
}

function BrandingUpload({
  kind,
  label,
  url,
  onUploaded,
}: {
  kind: "logo" | "favicon";
  label: string;
  url: string;
  onUploaded: (url: string) => void;
}) {
  const [uploading, setUploading] = useState(false);

  const upload = async (file: File) => {
    setUploading(true);
    const fd = new FormData();
    fd.append("file", file);
    try {
      const res = await api.post(`/api/v1/cms/landing/upload/branding?kind=${kind}`, fd, {
        headers: { ...getAuthHeaders(), "Content-Type": "multipart/form-data" },
      });
      onUploaded(res.data.url);
      toast.success("Uploaded", `${label} synced to landing`);
    } catch {
      toast.error("Upload failed", "Could not upload file");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
      <label className="mb-3 block text-[13px] font-medium text-slate-300">{label}</label>
      <div className="flex items-start gap-4">
        <label className="flex-1 cursor-pointer">
          <input
            type="file"
            accept="image/*,.ico"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) upload(f);
            }}
          />
          <div
            className={cn(
              "rounded-xl border-2 border-dashed p-4 transition-all",
              uploading
                ? "border-sky-400/50 bg-sky-500/5"
                : "border-white/10 hover:border-sky-400/30 hover:bg-white/[0.03]"
            )}
          >
            <div className="flex flex-col items-center gap-2">
              {uploading ? (
                <div className="h-7 w-7 animate-spin rounded-full border-2 border-sky-400 border-t-transparent" />
              ) : (
                <Upload className="h-6 w-6 text-slate-500" />
              )}
              <span className="text-xs text-slate-400">
                {uploading ? "Uploading..." : "Click to upload"}
              </span>
            </div>
          </div>
        </label>
        {url && (
          <div className="h-24 w-24 rounded-xl border border-white/10 bg-black/40 p-2">
            <p className="mb-1 text-[10px] font-mono uppercase tracking-wider text-slate-500">Preview</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={assetUrl(url)} alt={label} className="h-full w-full object-contain" />
          </div>
        )}
      </div>
    </div>
  );
}
