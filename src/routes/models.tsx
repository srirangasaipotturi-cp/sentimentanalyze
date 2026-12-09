import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { useMemo } from "react";
import { Loader2, Play, Trophy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { GlassCard, PageHeader, SentimentBadge } from "@/components/app/ui";
import { computeMetrics, EVAL_SET, lexiconSentiment, SENTIMENTS, type Metrics } from "@/lib/sentiment";
import { evaluateAiModel } from "@/lib/sentiment.functions";

export const Route = createFileRoute("/models")({
  head: () => ({
    meta: [
      { title: "Model Comparison — SentimentAI" },
      { name: "description", content: "Compare sentiment models with accuracy, precision, recall, F1 and confusion matrices." },
      { property: "og:title", content: "Model Comparison — SentimentAI" },
      { property: "og:description", content: "Compare sentiment models side by side." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ModelsPage,
});

function Matrix({ m }: { m: Metrics }) {
  const max = Math.max(1, ...m.matrix.flat());
  return (
    <table className="w-full text-center text-xs">
      <caption className="mb-2 text-left text-muted-foreground">Rows: actual · Columns: predicted</caption>
      <thead><tr><th />{SENTIMENTS.map((s) => <th key={s} className="p-1 font-medium capitalize">{s}</th>)}</tr></thead>
      <tbody>
        {m.matrix.map((row, i) => (
          <tr key={i}><th className="p-1 text-left font-medium capitalize">{SENTIMENTS[i]}</th>
            {row.map((v, j) => <td key={j} className="p-1"><div className="rounded-md py-2 tabular-nums" style={{ background: `color-mix(in oklab, var(--primary) ${(v / max) * 80}%, transparent)` }}>{v}</div></td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ModelsPage() {
  const labels = EVAL_SET.map((s) => s.label);
  const lexPreds = useMemo(() => EVAL_SET.map((s) => lexiconSentiment(s.text).sentiment), []);
  const lex = useMemo(() => computeMetrics(labels, lexPreds), [labels, lexPreds]);
  const run = useServerFn(evaluateAiModel);
  const ai = useMutation({
    mutationFn: async () => {
      const r = await run({ data: { texts: EVAL_SET.map((s) => s.text) } });
      if (r.error || !r.labels) throw new Error(r.error ?? "Evaluation failed");
      return { preds: r.labels, ms: r.ms, metrics: computeMetrics(labels, r.labels) };
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Evaluation failed"),
  });
  const rows = [
    { name: "Lexicon baseline", m: lex },
    ...(ai.data ? [{ name: "AI language model", m: ai.data.metrics }] : []),
  ];
  const keys = ["accuracy", "precision", "recall", "f1"] as const;
  const best = (k: (typeof keys)[number]) => Math.max(...rows.map((r) => r.m[k]));

  return (
    <div>
      <PageHeader title="Model comparison" subtitle={`Both models are scored on the same ${EVAL_SET.length}-sentence labeled evaluation set, with three classes: positive, negative and neutral.`} />
      <GlassCard className="mb-6 overflow-x-auto">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-semibold">Metrics (macro-averaged)</h2>
          <Button onClick={() => ai.mutate()} disabled={ai.isPending} className="bg-brand">{ai.isPending ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />} {ai.data ? "Re-run" : "Run"} AI model evaluation</Button>
        </div>
        <table className="w-full min-w-[500px] text-sm">
          <thead><tr className="border-b border-border text-left text-muted-foreground"><th className="py-2">Model</th>{keys.map((k) => <th key={k} className="py-2 capitalize">{k === "f1" ? "F1 score" : k}</th>)}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name} className="border-b border-border/50">
                <td className="py-3 font-medium">{r.name}</td>
                {keys.map((k) => <td key={k} className="py-3 tabular-nums">{(r.m[k] * 100).toFixed(1)}%{rows.length > 1 && r.m[k] === best(k) && <Trophy className="ml-1 inline size-3.5 text-primary" aria-label="best" />}</td>)}
              </tr>
            ))}
            {!ai.data && <tr><td colSpan={5} className="py-3 text-muted-foreground">Run the AI evaluation to add it to the comparison.</td></tr>}
          </tbody>
        </table>
      </GlassCard>
      <div className="grid gap-6 md:grid-cols-2">
        {rows.map((r) => <GlassCard key={r.name}><h3 className="mb-3 font-display font-semibold">{r.name} — confusion matrix</h3><Matrix m={r.m} /></GlassCard>)}
      </div>
      <GlassCard className="mt-6 overflow-x-auto">
        <h2 className="mb-3 font-display text-lg font-semibold">Evaluation set</h2>
        <table className="w-full min-w-[600px] text-sm">
          <thead><tr className="text-left text-muted-foreground"><th className="py-2">Text</th><th>Label</th><th>Lexicon</th>{ai.data && <th>AI</th>}</tr></thead>
          <tbody>{EVAL_SET.map((s, i) => (
            <tr key={i} className="border-t border-border/50"><td className="py-2 pr-4">{s.text}</td><td><SentimentBadge value={s.label} /></td><td><SentimentBadge value={lexPreds[i] ?? "neutral"} /></td>{ai.data && <td><SentimentBadge value={ai.data.preds[i] ?? "neutral"} /></td>}</tr>
          ))}</tbody>
        </table>
      </GlassCard>
    </div>
  );
}
