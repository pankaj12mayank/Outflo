"use client";

import { AIProvidersManager } from "@/app/components/ai-providers-manager";
import { SoPageLayout } from "@/app/system-owner/components/SoPageLayout";
import { Cpu } from "lucide-react";

export default function SystemOwnerAIProvidersPage() {
  return (
    <SoPageLayout
      title="AI Providers"
      icon={Cpu}
      description="Manage platform-wide AI models, API keys, and default routing for every organization."
    >
      <AIProvidersManager scope="platform" />
    </SoPageLayout>
  );
}
