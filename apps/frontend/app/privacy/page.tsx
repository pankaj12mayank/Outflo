import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Shield } from "lucide-react";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How Outflo processes data: local-first storage, no sale of personal data, and your GDPR/CCPA rights.",
};

const sections = [
  {
    title: "1. Who this policy covers",
    body: [
      "Outflo is open-source, MIT-licensed outreach automation software (\u201cPowered by SSP\u201d). It can run as a hosted workspace or entirely on your own machine or server.",
      "When you self-host Outflo, the person or company operating your instance is the data controller for the information stored in it, and we never receive that data. When you use a hosted instance operated by the Outflo project, that operator acts as the controller for workspace data and as a processor on behalf of the organization that owns the workspace.",
      "Questions or requests can be sent to hello@outflo.com.",
    ],
  },
  {
    title: "2. Local-first storage",
    body: [
      "The desktop edition stores workspace data in a local SQLite database (\u201cLocalDB\u201d) on your device, with a browser-side offline queue for pending actions. Self-hosted deployments store data in the MongoDB instance you configure.",
      "Because of this design, data in a self-hosted instance stays under your control. Backups, retention and deletion of that data are managed by you.",
    ],
  },
  {
    title: "3. What data the software processes",
    list: [
      "Account and workspace details: name, email address, password hash, role, and organization membership.",
      "Business contact data that you import, scrape, or create: lead names, company details, job titles, email addresses, phone numbers, and activity history.",
      "Email content and metadata needed to send, receive, and track messages you ask the software to process.",
      "Configuration you provide, such as SMTP/IMAP credentials, AI provider keys, and payment gateway settings. These are stored in your instance's database and are used only to perform the actions you request.",
      "Technical logs (request timestamps, errors, and audit events) used to operate, secure, and debug the service.",
    ],
  },
  {
    title: "4. How data is used",
    body: [
      "Data is used to provide the features you request: discovering and enriching leads, drafting personalized emails, sending through your configured mail provider, syncing your inbox, showing analytics, and enforcing plan or security limits.",
      "We do not sell personal data, and we do not use your email content or lead lists to train models. AI features call the provider you configure; your content is sent to that provider only when you invoke an AI feature, subject to that provider's terms.",
    ],
  },
  {
    title: "5. Sharing and subprocessors",
    body: [
      "The software shares data only with services you configure or with infrastructure needed to run your deployment. Typical examples include your email/SMTP provider, your AI model provider, your payment gateway, and your hosting or backup provider.",
      "Data may also be disclosed when required by law, or to protect the rights, safety, and security of users or the service. We never sell or rent personal data.",
    ],
  },
  {
    title: "6. Retention",
    body: [
      "Data remains in your workspace until you or your workspace administrator deletes it, or until the instance is removed. Suppression records for unsubscribed or bounced addresses are kept while the workspace exists so that recipients are not contacted again.",
    ],
  },
  {
    title: "7. Your rights (GDPR, CCPA/CPRA)",
    body: [
      "Depending on where you live, you may have the right to access, correct, export, or delete personal data, to object to or restrict processing, and to lodge a complaint with a supervisory authority. California residents have the right to know, delete, correct, and opt out of the \u201csale\u201d or \u201csharing\u201d of personal information \u2014 Outflo does not sell or share personal information as those terms are defined by the CCPA/CPRA.",
      "To exercise a right, contact hello@outflo.com. For data held in a self-hosted instance, contact the administrator of that instance, since we cannot access it. We will not discriminate against you for exercising your rights.",
    ],
  },
  {
    title: "8. Cold email, consent, and unsubscribe",
    body: [
      "Outflo is an outreach tool, and the organization sending email is responsible for having a lawful basis and for complying with laws such as CAN-SPAM, GDPR, and PECR. Recipients must be able to object at any time.",
      "Every message sent through the Outflo email engine includes a one-click unsubscribe header and honors opt-outs. Unsubscribed and bounced addresses are suppressed automatically before future sends, and the public unsubscribe page requires no login.",
    ],
  },
  {
    title: "9. Security",
    body: [
      "Passwords are stored as one-way hashes, access tokens are signed, and API routes enforce role-based permissions. No system is perfectly secure, so keep your instance patched, protect your secret keys, and use HTTPS in production.",
    ],
  },
  {
    title: "10. Cookies",
    body: [
      "Outflo uses a small number of essential cookies and local browser storage. See the cookie notice for details.",
    ],
  },
  {
    title: "11. Changes to this policy",
    body: [
      "We may update this policy as the software evolves. Material changes will be reflected on this page with a new revision date.",
    ],
  },
];

export default function PrivacyPage() {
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
            <Shield className="h-7 w-7" />
          </div>
          <div>
            <span className="mb-2 inline-block font-mono text-xs uppercase tracking-[0.2em] text-emerald-400">
              Legal
            </span>
            <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
              Privacy <span className="text-gradient-emerald">Policy</span>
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
          <Link href="/terms" className="transition-colors hover:text-white">Terms of Service</Link>
          <Link href="/cookies" className="transition-colors hover:text-white">Cookie Notice</Link>
          <a href="mailto:hello@outflo.com" className="transition-colors hover:text-white">hello@outflo.com</a>
        </div>
      </main>
    </div>
  );
}
