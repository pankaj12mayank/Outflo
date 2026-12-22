import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "Terms for using Outflo, the MIT-licensed AI outreach automation platform.",
};

const sections = [
  {
    title: "1. Acceptance",
    body: [
      "By accessing or using Outflo, you agree to these terms. If you use the software on behalf of an organization, you represent that you can bind that organization, and \u201cyou\u201d includes it. If you do not agree, do not use the service.",
    ],
  },
  {
    title: "2. The software and its license",
    body: [
      "Outflo is released under the MIT License. That license governs your right to use, copy, modify, and distribute the source code, and it is not replaced by these terms. These terms cover the hosted service and the operation of a workspace where applicable.",
      "The desktop and self-hosted editions run on infrastructure you control. You are responsible for securing, backing up, and maintaining that deployment.",
    ],
  },
  {
    title: "3. Accounts and workspaces",
    body: [
      "You must provide accurate account information, keep your credentials confidential, and promptly notify your workspace administrator of any unauthorized use. You are responsible for activity performed under your account and for the permissions you grant teammates.",
    ],
  },
  {
    title: "4. Acceptable use",
    list: [
      "Do not send spam or messages to people who have not consented where consent is required, and honor unsubscribe and do-not-contact requests immediately.",
      "Comply with all applicable email, privacy, and anti-spam laws (including CAN-SPAM, GDPR, PECR, and the CCPA/CPRA) when using the outreach features.",
      "Do not scrape or contact individuals where doing so is unlawful, do not circumvent rate limits or access controls, and do not use the service to harass anyone.",
      "Do not upload malware, attempt to breach the service, or use it to infringe the rights of others.",
      "Do not resell or rebrand a hosted workspace as your own service unless your license and plan allow it.",
    ],
  },
  {
    title: "5. Your data and content",
    body: [
      "You retain ownership of the leads, email content, and other data you import or create. You grant the operator of your instance permission to store and process that content solely to provide the features you request.",
      "You are responsible for having a lawful basis to process the contact data you upload and for the emails you send. Our privacy policy describes how data is handled.",
    ],
  },
  {
    title: "6. Email sending and third-party services",
    body: [
      "Outflo sends email through the SMTP or email provider you configure, and AI features call the model provider you configure. Your use of those services is subject to their terms and limits. You are responsible for the sender reputation, deliverability, and content of messages sent from your workspace.",
      "Outflo includes automatic suppression for unsubscribed and bounced addresses, but this is a safety net, not a substitute for your own compliance obligations.",
    ],
  },
  {
    title: "7. Fees and plans",
    body: [
      "Some deployments offer paid plans or seat limits. Prices, billing cycles, and plan limits are shown in the workspace or on the landing page at the time of purchase. Paid features may be suspended if payment fails. Self-hosted use of the open-source software has no fee from us.",
    ],
  },
  {
    title: "8. Availability and changes",
    body: [
      "The service is provided on an as-is, as-available basis. Features may change as the project evolves. We may suspend or terminate access for material violations of these terms, for security reasons, or where required by law.",
    ],
  },
  {
    title: "9. Disclaimers",
    body: [
      "THE SERVICE IS PROVIDED \u201cAS IS\u201d WITHOUT WARRANTIES OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, AND NON-INFRINGEMENT. We do not warrant that the service will be uninterrupted, error-free, or that any outreach will achieve a particular result.",
    ],
  },
  {
    title: "10. Limitation of liability",
    body: [
      "TO THE MAXIMUM EXTENT PERMITTED BY LAW, WE ARE NOT LIABLE FOR INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, OR FOR LOST PROFITS, DATA, OR GOODWILL, ARISING FROM YOUR USE OF THE SERVICE. OUR TOTAL AGGREGATE LIABILITY WILL NOT EXCEED THE AMOUNT YOU PAID FOR THE SERVICE IN THE TWELVE MONTHS BEFORE THE CLAIM, OR USD 100 IF YOU PAID NOTHING.",
      "Some jurisdictions do not allow these exclusions, so parts of them may not apply to you. Nothing here limits liability that cannot be limited by law.",
    ],
  },
  {
    title: "11. Termination",
    body: [
      "You may stop using the service at any time. On termination, your workspace data may be deleted after a reasonable retention period, except for records the operator must keep for legal or suppression purposes.",
    ],
  },
  {
    title: "12. Governing law and contact",
    body: [
      "These terms are governed by the laws applicable to the operator of the Outflo instance you use, without regard to conflict-of-law rules. Questions can be sent to hello@outflo.com.",
    ],
  },
];

export default function TermsPage() {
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
            <FileText className="h-7 w-7" />
          </div>
          <div>
            <span className="mb-2 inline-block font-mono text-xs uppercase tracking-[0.2em] text-emerald-400">
              Legal
            </span>
            <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
              Terms of <span className="text-gradient-emerald">Service</span>
            </h1>
            <p className="mt-2 text-sm text-slate-400">Last updated: December 2026</p>
          </div>
        </div>

        <div className="glass-obsidian space-y-9 p-6 sm:p-10">
          {sections.map((section) => (
            <section key={section.title} className="space-y-3">
              <h2 className="font-display text-lg font-semibold text-white">{section.title}</h2>
              {section.body?.map((paragraph) => (
                <p key={paragraph} className="text-sm leading-relaxed text-slate-400">
                  {paragraph}
                </p>
              ))}
              {section.list && (
                <ul className="space-y-2.5">
                  {section.list.map((item) => (
                    <li key={item} className="flex gap-3 text-sm leading-relaxed text-slate-400">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-400">
          <Link href="/privacy" className="transition-colors hover:text-white">Privacy Policy</Link>
          <Link href="/cookies" className="transition-colors hover:text-white">Cookie Notice</Link>
          <a href="mailto:hello@outflo.com" className="transition-colors hover:text-white">hello@outflo.com</a>
        </div>
      </main>
    </div>
  );
}
