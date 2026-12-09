import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Activity, FileText, Gauge, Video } from "lucide-react";
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { GlassCard, PageHeader, SentimentBadge } from "@/components/app/ui";
import { listAnalyses } from "@/lib/history";
import { SENTIMENT_COLORS } from "@/lib/palette";

export const Route = createFileRoute("/_authenticated/analytics")({
  head: () => ({
    meta: [
      { title: "Analytics — SentimentAI" },
      { name: "description", content: "Sentiment statistics and trends across your analyses." },
      { property: "og:title", content: "Analytics — SentimentAI" },
      { property: "og:description", content: "Sentiment statistics and trends." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AnalyticsPage,
});

const tip = { background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 };

function AnalyticsPage() {
  const { data = [], isLoading } = useQuery({ queryKey: ["analyses"], queryFn: listAnalyses });
  const total = data.length;
  const avgConf = total ? data.reduce((a, r) => a + (r.confidence ?? 0), 0) / total : 0;
  const pie = (["positive", "negative", "neutral"] as const).map((s) => ({ name: s, value: data.filter((r) => r.sentiment === s).length }));
  const byDay = new Map<string, { day: string; positive: number; negative: number; neutral: number }>();
  [...data].reverse().forEach((r) => {
    const day = r.created_at.slice(0, 10);
    const e = byDay.get(day) ?? { day, positive: 0, negative: 0, neutral: 0 };
    if (r.sentiment === "positive" || r.sentiment === "negative" || r.sentiment === "neutral") e[r.sentiment]++;
    byDay.set(day, e);
  });
  const cards = [
    { label: "Total analyses", value: total, icon: Activity },
    { label: "Text", value: data.filter((r) => r.kind === "text").length, icon: FileText },
    { label: "Video", value: data.filter((r) => r.kind === "video").length, icon: Video },
    { label: "Avg confidence", value: `${(avgConf * 100).toFixed(0)}%`, icon: Gauge },
  ];
  return (
    <div>
      <PageHeader title="Analytics" subtitle="How the content you've analyzed feels, at a glance." />
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map((c) => (
          <GlassCard key={c.label}><c.icon className="mb-3 size-5 text-primary" aria-hidden="true" /><p className="font-display text-3xl font-semibold tabular-nums">{isLoading ? "–" : c.value}</p><p className="text-sm text-muted-foreground">{c.label}</p></GlassCard>
        ))}
      </div>
      {total === 0 && !isLoading ? (
        <GlassCard className="py-16 text-center text-muted-foreground">No analyses yet. Analyze some text or a video to see your statistics here.</GlassCard>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_1.6fr]">
          <GlassCard>
            <h2 className="mb-2 font-display text-lg font-semibold">Sentiment distribution</h2>
            <div className="h-64"><ResponsiveContainer><PieChart><Pie data={pie} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={3} label={({ name, value }) => (value ? `${name} ${value}` : "")}>{pie.map((p) => <Cell key={p.name} fill={SENTIMENT_COLORS[p.name]} />)}</Pie><Tooltip contentStyle={tip} /></PieChart></ResponsiveContainer></div>
          </GlassCard>
          <GlassCard>
            <h2 className="mb-2 font-display text-lg font-semibold">Analyses over time</h2>
            <div className="h-64"><ResponsiveContainer><AreaChart data={[...byDay.values()]}><CartesianGrid stroke="var(--border)" vertical={false} /><XAxis dataKey="day" stroke="var(--muted-foreground)" fontSize={12} /><YAxis allowDecimals={false} stroke="var(--muted-foreground)" fontSize={12} /><Tooltip contentStyle={tip} />
              {(["positive", "neutral", "negative"] as const).map((k) => <Area key={k} type="monotone" dataKey={k} stackId="1" stroke={SENTIMENT_COLORS[k]} fill={SENTIMENT_COLORS[k]} fillOpacity={0.35} />)}
            </AreaChart></ResponsiveContainer></div>
          </GlassCard>
          <GlassCard className="lg:col-span-2">
            <h2 className="mb-3 font-display text-lg font-semibold">Recent activity</h2>
            <ul className="divide-y divide-border/60">
              {data.slice(0, 6).map((r) => (
                <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2 text-sm">
                  <span className="truncate">{r.kind === "video" ? "🎬 " : ""}{r.input_preview}</span><SentimentBadge value={r.sentiment} />
                </li>
              ))}
            </ul>
          </GlassCard>
        </div>
      )}
    </div>
  );
}
