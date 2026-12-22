import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Cookie } from "lucide-react";

export const metadata: Metadata = {
  title: "Cookie Notice",
  description:
    "What cookies and local storage Outflo uses, and how to control them.",
};

const table = [
  {
    name: "Session / authentication cookie",
    purpose: "Keeps you signed in and identifies your workspace.",
    duration: "Until logout or token expiry",
    essential: true,
  },
  {
    name: "Security cookies",
    purpose: "Protects forms and API requests against cross-site request forgery and abuse.",
    duration: "Session",
    essential: true,
  },
  {
    name: "Preference storage",
    purpose: "Remembers theme, layout, and workspace settings you choose.",
    duration: "Until cleared",
    essential: true,
  },
  {
    name: "Offline queue (localStorage / IndexedDB)",
    purpose: "Holds pending actions so the desktop and PWA editions keep working offline.",
    duration: "Until cleared or synced",
    essential: true,
  },
  {
    name: "Advertising / cross-site tracking",
    purpose: "None. Outflo does not set advertising or cross-site tracking cookies by default.",
    duration: "\u2014",
    essential: false,
  },
];

const sections = [
  {
    title: "What cookies are",
    body: [
      "Cookies are small text files a site stores in your browser. Outflo also uses localStorage and IndexedDB, which work similarly but stay on your device.",
    ],
  },
  {
    title: "What Outflo uses",
    body: [
      "Only essential storage is used by default: signing you in, protecting requests, remembering preferences, and queuing actions while offline. We do not use advertising cookies or sell tracking data.",
    ],
  },
  {
    title: "Third-party cookies",
    body: [
      "If you connect an integration \u2014 for example an SMTP provider, AI model provider, or payment gateway \u2014 that service may set its own cookies or storage when you interact with it. Those are governed by the third party's policy.",
    ],
  },
  {
    title: "Managing cookies",
    body: [
      "You can block or delete cookies in your browser settings. Blocking essential cookies will sign you out and may break parts of the workspace. Clearing site data also clears the offline queue, so sync pending actions first.",
    ],
  },
];

export default function CookiesPage() {
  return (
    <div className="min-h-screen bg-[#050508] text-white selection:bg-sky-500/30 selection:text-sky-200">
      <nav className="border-b border-white/[0.07] bg-[#08080c]/80 backdrop-blur-2xl">
        <div className="mx-auto flex h-[72px] w-full max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link href="/landing" className="group flex items-center gap-3">
            <img
              src="/icon.svg"
              alt="Outflo"
              className="h-9 w-9 rounded-xl shadow-[0_6px_22px_rgba(37,99,235,0.42)] transition-transform group-hover:scale-105"
            />
            <span className="font-display text-lg font-bold tracking-tight">Outflo</span>
          </Link>
          <Link
            href="/landing"
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-white/[0.08] hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to landing
          </Link>
        </div>
      </nav>

      <main className="mx-auto w-full max-w-4xl px-4 py-14 sm:px-6">
        <div className="mb-8 flex items-start gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-sky-500/25 bg-sky-500/15 text-sky-400">
            <Cookie className="h-7 w-7" />
          </div>
          <div>
            <span className="mb-2 inline-block font-mono text-xs uppercase tracking-[0.2em] text-emerald-400">
              Legal
            </span>
            <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
              Cookie <span className="text-gradient-emerald">Notice</span>
            </h1>
            <p className="mt-2 text-sm text-slate-400">Last updated: December 2026</p>
          </div>
        </div>

        <div className="glass-obsidian p-6 sm:p-10">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 font-mono text-xs uppercase tracking-wider text-slate-500">
                  <th className="py-3 pr-4 font-medium">Storage</th>
                  <th className="py-3 pr-4 font-medium">Purpose</th>
                  <th className="py-3 pr-4 font-medium">Duration</th>
                  <th className="py-3 font-medium">Essential</th>
                </tr>
              </thead>
              <tbody>
                {table.map((row) => (
                  <tr key={row.name} className="border-b border-white/[0.06] align-top last:border-0">
                    <td className="py-4 pr-4 font-medium text-white">{row.name}</td>
                    <td className="py-4 pr-4 text-slate-400">{row.purpose}</td>
                    <td className="py-4 pr-4 text-slate-400">{row.duration}</td>
                    <td className="py-4">
                      <span
                        className={
                          row.essential
                            ? "rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-300"
                            : "rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs font-medium text-slate-400"
                        }
                      >
                        {row.essential ? "Yes" : "No"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-9 space-y-9">
            {sections.map((section) => (
              <section key={section.title} className="space-y-3">
                <h2 className="font-display text-lg font-semibold text-white">{section.title}</h2>
                {section.body.map((paragraph) => (
                  <p key={paragraph} className="text-sm leading-relaxed text-slate-400">
                    {paragraph}
                  </p>
                ))}
              </section>
            ))}
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-400">
          <Link href="/privacy" className="transition-colors hover:text-white">Privacy Policy</Link>
          <Link href="/terms" className="transition-colors hover:text-white">Terms of Service</Link>
          <a href="mailto:hello@outflo.com" className="transition-colors hover:text-white">hello@outflo.com</a>
        </div>
      </main>
    </div>
  );
}
