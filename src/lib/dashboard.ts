export interface DashboardRow { kind: string; sentiment: string }
export interface DashboardSummary {
  total: number; text: number; video: number;
  positive: number; negative: number; neutral: number;
  /** Share of all analyses, 0–100, rounded. */
  share: { positive: number; negative: number; neutral: number };
}

/** Totals for the dashboard. Shares are of every analysis, including ones with no clear result. */
export function summarize(rows: DashboardRow[]): DashboardSummary {
  const count = (s: string) => rows.filter((r) => r.sentiment === s).length;
  const total = rows.length;
  const positive = count("positive"), negative = count("negative"), neutral = count("neutral");
  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0);
  return {
    total, text: rows.filter((r) => r.kind === "text").length, video: rows.filter((r) => r.kind === "video").length,
    positive, negative, neutral,
    share: { positive: pct(positive), negative: pct(negative), neutral: pct(neutral) },
  };
}

export function timeAgo(iso: string, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}
