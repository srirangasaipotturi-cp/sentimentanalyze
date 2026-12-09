import { Frown, Meh, Smile, HelpCircle } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const MAP = {
  positive: { icon: Smile, label: "Positive", cls: "text-positive bg-positive/15 border-positive/30" },
  negative: { icon: Frown, label: "Negative", cls: "text-negative bg-negative/15 border-negative/30" },
  neutral: { icon: Meh, label: "Neutral", cls: "text-neutral bg-neutral/15 border-neutral/30" },
  undetermined: { icon: HelpCircle, label: "Undetermined", cls: "text-muted-foreground bg-muted border-border" },
} as const;

export function SentimentBadge({ value, size = "sm" }: { value: string; size?: "sm" | "lg" }) {
  const m = MAP[(value in MAP ? value : "undetermined") as keyof typeof MAP];
  const Icon = m.icon;
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border font-medium", m.cls, size === "lg" ? "px-4 py-2 text-lg" : "px-2.5 py-0.5 text-xs")}>
      <Icon className={size === "lg" ? "size-5" : "size-3.5"} aria-hidden="true" />
      {m.label}
    </span>
  );
}

export function GlassCard({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("glass p-5", className)}>{children}</div>;
}

export function PageHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <header className="mb-8">
      <h1 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">{title}</h1>
      <p className="mt-2 max-w-2xl text-muted-foreground">{subtitle}</p>
    </header>
  );
}

export function ScoreBars({ scores }: { scores: Record<"positive" | "negative" | "neutral", number> }) {
  const rows = [
    { k: "positive" as const, label: "Positive", cls: "bg-positive" },
    { k: "neutral" as const, label: "Neutral", cls: "bg-neutral" },
    { k: "negative" as const, label: "Negative", cls: "bg-negative" },
  ];
  return (
    <div className="space-y-3">
      {rows.map((r) => (
        <div key={r.k}>
          <div className="mb-1 flex justify-between text-sm"><span className="text-muted-foreground">{r.label}</span><span className="tabular-nums">{(scores[r.k] * 100).toFixed(1)}%</span></div>
          <div className="h-2 overflow-hidden rounded-full bg-muted"><div className={cn("h-full rounded-full transition-all duration-700", r.cls)} style={{ width: `${scores[r.k] * 100}%` }} /></div>
        </div>
      ))}
    </div>
  );
}
