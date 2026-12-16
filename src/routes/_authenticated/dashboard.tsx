import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, FileText, Frown, Meh, Smile, Video } from "lucide-react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { Button } from "@/components/ui/button";
import { GlassCard, PageHeader, SentimentBadge } from "@/components/app/ui";
import { summarize, timeAgo } from "@/lib/dashboard";
import { listAnalyses } from "@/lib/history";
import { SENTIMENT_COLORS } from "@/lib/palette";
import { getProfile } from "@/lib/profile";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — SentimentAI" },
      { name: "description", content: "Your SentimentAI overview: totals, recent analyses and quick access to text and video analysis." },
      { property: "og:title", content: "Dashboard — SentimentAI" },
      { property: "og:description", content: "Your sentiment analysis overview." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: DashboardPage,
});

const tip = { background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 };

function DashboardPage() {
  const { data = [], isLoading } = useQuery({ queryKey: ["analyses"], queryFn: listAnalyses });
  const { data: profile } = useQuery({ queryKey: ["profile"], queryFn: getProfile });
  const s = summarize(data);
  const stats = [
    { label: "Text analyses", value: s.text, note: null, icon: FileText, cls: "text-primary" },
    { label: "Video analyses", value: s.video, note: null, icon: Video, cls: "text-primary" },
    { label: "Positive", value: s.positive, note: `${s.share.positive}%`, icon: Smile, cls: "text-positive" },
    { label: "Negative", value: s.negative, note: `${s.share.negative}%`, icon: Frown, cls: "text-negative" },
    { label: "Neutral", value: s.neutral, note: `${s.share.neutral}%`, icon: Meh, cls: "text-neutral" },
  ];
  const pie = (["positive", "negative", "neutral"] as const).map((k) => ({ name: k, value: s[k] }));
  const empty = !isLoading && s.total === 0;

  return (
    <div>
      <PageHeader title={profile?.display_name ? `Welcome back, ${profile.display_name}` : "Welcome back"} subtitle="Your analyses at a glance, and a quick way to start a new one." />

      <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
        {stats.map((c) => (
          <GlassCard key={c.label}>
            <c.icon className={`mb-3 size-5 ${c.cls}`} aria-hidden="true" />
            <p className="font-display text-3xl font-semibold tabular-nums">{isLoading ? "–" : c.value}{c.note && !isLoading && <span className="ml-2 text-sm font-normal text-muted-foreground">{c.note}</span>}</p>
            <p className="text-sm text-muted-foreground">{c.label}</p>
          </GlassCard>
        ))}
      </div>

      <div className="mb-6 grid gap-4 md:grid-cols-2">
        <GlassCard className="flex flex-col items-start gap-3">
          <span className="grid size-10 place-items-center rounded-lg bg-brand"><FileText className="size-5 text-primary-foreground" aria-hidden="true" /></span>
          <h2 className="font-display text-lg font-semibold">Analyze text</h2>
          <p className="text-sm text-muted-foreground">Paste a review or message and see whether it reads positive, negative or neutral.</p>
          <Button asChild className="mt-auto bg-brand"><Link to="/text">Start text analysis <ArrowRight className="size-4" /></Link></Button>
        </GlassCard>
        <GlassCard className="flex flex-col items-start gap-3">
          <span className="grid size-10 place-items-center rounded-lg bg-brand"><Video className="size-5 text-primary-foreground" aria-hidden="true" /></span>
          <h2 className="font-display text-lg font-semibold">Analyze a video or MP3</h2>
          <p className="text-sm text-muted-foreground">Upload a recording to read facial expressions and speech together.</p>
          <Button asChild className="mt-auto bg-brand"><Link to="/video">Start video analysis <ArrowRight className="size-4" /></Link></Button>
        </GlassCard>
      </div>

      {empty ? (
        <GlassCard className="py-14 text-center text-muted-foreground">No analyses yet. Run your first one above and it will show up here.</GlassCard>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_1.6fr]">
          <GlassCard>
            <div className="mb-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
              <h2 className="truncate font-display text-lg font-semibold">Sentiment overview</h2>
              <Link to="/analytics" className="shrink-0 text-sm text-primary hover:underline">Open analytics</Link>
            </div>
            <div className="h-56">
              <ResponsiveContainer><PieChart><Pie data={pie} dataKey="value" nameKey="name" innerRadius={50} outerRadius={82} paddingAngle={3}>{pie.map((p) => <Cell key={p.name} fill={SENTIMENT_COLORS[p.name]} />)}</Pie><Tooltip contentStyle={tip} /></PieChart></ResponsiveContainer>
            </div>
            <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              {pie.map((p) => <li key={p.name} className="flex items-center gap-1.5 capitalize"><span className="size-2.5 rounded-full" style={{ background: SENTIMENT_COLORS[p.name] }} />{p.name} {p.value}</li>)}
            </ul>
          </GlassCard>
          <GlassCard>
            <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
              <h2 className="truncate font-display text-lg font-semibold">Recent activity</h2>
              <Link to="/history" className="shrink-0 text-sm text-primary hover:underline">View all history</Link>
            </div>
            <ul className="divide-y divide-border/60">
              {data.slice(0, 5).map((r) => (
                <li key={r.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-2.5 text-sm">
                  {r.kind === "video" ? <Video className="size-4 text-muted-foreground" aria-label="Video" /> : <FileText className="size-4 text-muted-foreground" aria-label="Text" />}
                  <span className="min-w-0"><span className="block truncate">{r.input_preview}</span><span className="text-xs text-muted-foreground">{timeAgo(r.created_at)}</span></span>
                  <SentimentBadge value={r.sentiment} />
                </li>
              ))}
            </ul>
          </GlassCard>
        </div>
      )}
    </div>
  );
}
