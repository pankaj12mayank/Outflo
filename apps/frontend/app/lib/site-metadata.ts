import type { Metadata } from "next";

export const siteMetadata: Metadata = {
  title: {
    default: "Outflo — AI Outreach Automation | Powered by SSP",
    template: "%s | Outflo",
  },
  description:
    "AI-powered outreach automation for lead discovery, campaigns, and email sequences. Powered by SSP.",
};

export function pageMetadata(title: string, description?: string): Metadata {
  return {
    title,
    description: description ?? siteMetadata.description,
  };
}
