"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api, { aiAPI } from "@/app/lib/api";

export interface AIFeaturesConfig {
  auto_personalization: boolean;
  subject_suggestions: boolean;
  cta_generation: boolean;
  reply_classification: boolean;
  readability_improvement: boolean;
  outreach_optimization: boolean;
}

export interface ScoringRulesConfig {
  hot_threshold: number;
  warm_threshold: number;
  weight_email: number;
  weight_phone: number;
  weight_website: number;
  weight_company: number;
  weight_title: number;
  weight_enriched: number;
}

export interface WorkspaceAISettings {
  provider: string;
  provider_type?: string;
  provider_name?: string;
  model: string;
  is_free?: boolean;
  healthy?: boolean;
  temperature: number;
  max_tokens: number;
  features: AIFeaturesConfig;
  scoring: ScoringRulesConfig;
}

export const DEFAULT_AI_FEATURES: AIFeaturesConfig = {
  auto_personalization: true,
  subject_suggestions: true,
  cta_generation: true,
  reply_classification: true,
  readability_improvement: false,
  outreach_optimization: false,
};

export const DEFAULT_SCORING_RULES: ScoringRulesConfig = {
  hot_threshold: 75,
  warm_threshold: 50,
  weight_email: 25,
  weight_phone: 12,
  weight_website: 13,
  weight_company: 10,
  weight_title: 10,
  weight_enriched: 10,
};

export function useAISettings() {
  return useQuery<WorkspaceAISettings>({
    queryKey: ["ai-settings"],
    queryFn: async () => {
      const res = await aiAPI.getSettings();
      const d = res.data || {};
      return {
        provider: d.provider || "free",
        provider_type: d.provider_type || d.provider || "free",
        provider_name: d.provider_name || (d.provider === "free" ? "Outflo Free AI (Keyless)" : d.provider || "Outflo Free AI (Keyless)"),
        model: d.model || "outflo-free-v1",
        is_free: typeof d.is_free === "boolean" ? d.is_free : (d.provider_type || d.provider || "free") === "free",
        healthy: typeof d.healthy === "boolean" ? d.healthy : true,
        temperature: typeof d.temperature === "number" ? d.temperature : 0.7,
        max_tokens: typeof d.max_tokens === "number" ? d.max_tokens : 1024,
        features: { ...DEFAULT_AI_FEATURES, ...(d.features || {}) },
        scoring: { ...DEFAULT_SCORING_RULES, ...(d.scoring || {}) },
      };
    },
    staleTime: 10_000,
  });
}

export function useUpdateAISettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<WorkspaceAISettings>) => {
      const res = await aiAPI.updateSettings(payload);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ai-settings"] });
      queryClient.invalidateQueries({ queryKey: ["ai-status"] });
      queryClient.invalidateQueries({ queryKey: ["ai-models"] });
      queryClient.invalidateQueries({ queryKey: ["ai-providers"] });
    },
  });
}

export function classifyLeadScore(
  score: number,
  scoring?: Partial<ScoringRulesConfig>
): { tier: "Hot" | "Warm" | "Cold"; badgeClass: string; barClass: string } {
  const hot = scoring?.hot_threshold ?? DEFAULT_SCORING_RULES.hot_threshold;
  const warm = scoring?.warm_threshold ?? DEFAULT_SCORING_RULES.warm_threshold;
  if (score >= hot) {
    return {
      tier: "Hot",
      badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
      barClass: "bg-emerald-400",
    };
  }
  if (score >= warm) {
    return {
      tier: "Warm",
      badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/30",
      barClass: "bg-amber-400",
    };
  }
  return {
    tier: "Cold",
    badgeClass: "bg-sky-500/15 text-sky-300 border-sky-500/30",
    barClass: "bg-sky-400",
  };
}
