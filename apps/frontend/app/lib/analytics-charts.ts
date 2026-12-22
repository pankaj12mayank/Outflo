/** Build chart-friendly series from analytics API payloads */

function toNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function buildEmailTrendFromOverview(overview: Record<string, unknown> | undefined) {
  const emails = (overview?.emails as Record<string, unknown>) || {};
  const sent = toNumber(emails.sent) ?? 0;
  const opened = toNumber(emails.opened) ?? 0;
  const replied = toNumber(emails.replied) ?? 0;
  const clicked = toNumber(emails.clicked) ?? 0;
  if (!sent && !opened && !replied && !clicked) return [];
  // The overview API only exposes totals, not a per-day breakdown, so show the
  // total as a single value instead of inventing a trend.
  return [{ name: "Total", sent, opened, replied, clicked }];
}

export function buildFunnelFromOverview(overview: Record<string, unknown> | undefined) {
  const emails = (overview?.emails as Record<string, unknown>) || {};
  const sent = toNumber(emails.sent) ?? 0;
  if (!sent) return [];
  const pct = (v: number) => Math.round((v / sent) * 100);
  const stages: { name: string; value: number; percentage: number; color: string }[] = [
    { name: "Sent", value: sent, percentage: 100, color: "#8B5CF6" },
  ];
  const delivered = toNumber(emails.delivered);
  if (delivered !== null) {
    stages.push({ name: "Delivered", value: delivered, percentage: pct(delivered), color: "#06B6D4" });
  }
  const opened = toNumber(emails.opened);
  if (opened !== null) {
    stages.push({ name: "Opened", value: opened, percentage: pct(opened), color: "#10B981" });
  }
  const clicked = toNumber(emails.clicked);
  if (clicked !== null) {
    stages.push({ name: "Clicked", value: clicked, percentage: pct(clicked), color: "#F59E0B" });
  }
  const replied = toNumber(emails.replied);
  if (replied !== null) {
    stages.push({ name: "Replied", value: replied, percentage: pct(replied), color: "#EF4444" });
  }
  return stages;
}

export function buildSourcesFromLeadAnalytics(leadData: Record<string, unknown> | undefined) {
  const sources = (leadData?.sources as { name: string; value: number }[]) || [];
  const colors = ["#8B5CF6", "#06B6D4", "#10B981", "#F59E0B", "#EF4444"];
  return sources.map((s, i) => ({
    name: s.name,
    value: s.value,
    color: colors[i % colors.length],
  }));
}

export function buildCampaignPerformance(campaignData: Record<string, unknown> | undefined) {
  const items = (campaignData?.campaigns as Record<string, unknown>[]) || [];
  return items.map((c) => ({
    name: String(c.name || "Campaign").slice(0, 20),
    sent: toNumber(c.sent ?? c.emails_sent) ?? 0,
    replied: toNumber(c.replied ?? c.emails_replied) ?? 0,
    openRate: toNumber(c.open_rate ?? c.openRate) ?? 0,
  }));
}

export function buildAiUsage(aiData: Record<string, unknown> | undefined) {
  const gens = toNumber(aiData?.total_generations) ?? 0;
  const enrich = toNumber(aiData?.total_enrichments) ?? 0;
  // Only surface counts the API actually returns; do not derive token usage.
  const items: { feature: string; generations: number }[] = [];
  if (gens) items.push({ feature: "Generations", generations: gens });
  if (enrich) items.push({ feature: "Enrichments", generations: enrich });
  return items;
}
