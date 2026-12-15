import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Outflo — AI Outreach Automation (Powered by SSP)",
    short_name: "Outflo",
    description:
      "AI-powered outreach automation for lead discovery, enrichment, sequences, and campaigns. Powered by SSP.",
    start_url: "/app/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "any",
    lang: "en",
    dir: "ltr",
    prefer_related_applications: false,
    background_color: "#050508",
    theme_color: "#2563eb",
    categories: ["business", "productivity"],
    shortcuts: [
      {
        name: "Leads CRM",
        short_name: "Leads",
        description: "Open your lead pipeline",
        url: "/app/leads",
      },
      {
        name: "Unified Inbox",
        short_name: "Inbox",
        description: "Read and reply to emails",
        url: "/app/inbox",
      },
      {
        name: "Autopilot",
        short_name: "Autopilot",
        description: "Run the zero-touch outreach pipeline",
        url: "/app/automation",
      },
    ],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
