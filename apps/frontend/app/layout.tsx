import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";
import { RootProviders } from "./providers/root-providers";

export const metadata: Metadata = {
  title: {
    default: "Outflo — AI Outreach Automation | Powered by SSP",
    template: "%s | Outflo",
  },
  description:
    "AI-powered outreach automation platform for lead discovery, enrichment, sequences, and campaign orchestration. Powered by SSP.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Outflo",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#05060b",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="font-sans bg-[var(--color-bg-primary)] text-[var(--color-text-primary)]">
        <RootProviders>{children}</RootProviders>
      </body>
    </html>
  );
}
