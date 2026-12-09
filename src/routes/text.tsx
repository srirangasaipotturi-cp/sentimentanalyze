import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { GlassCard, PageHeader, ScoreBars, SentimentBadge } from "@/components/app/ui";
import { analyzeText } from "@/lib/sentiment.functions";
import { lexiconSentiment, type TextResult } from "@/lib/sentiment";
import { saveAnalysis } from "@/lib/history";

export const Route = createFileRoute("/text")({
  head: () => ({
    meta: [
      { title: "Text Sentiment Analysis — SentimentAI" },
      { name: "description", content: "Classify any text as positive, negative or neutral with AI." },
      { property: "og:title", content: "Text Sentiment Analysis — SentimentAI" },
      { property: "og:description", content: "Classify any text as positive, negative or neutral with AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TextPage,
});

const SAMPLES = [
  "This movie was an absolute delight — brilliant performances and a story that stayed with me for days.",
  "I waited forty minutes for a cold meal and the staff didn't even apologize. Never again.",
  "The update adds a new settings page and changes the default font size.",
];

function TextPage() {
  const [text, setText] = useState("");
  const [model, setModel] = useState<"ai" | "lexicon">("ai");
  const [result, setResult] = useState<TextResult | null>(null);
  const qc = useQueryClient();
  const run = useServerFn(analyzeText);
  const m = useMutation({
    mutationFn: async (t: string) => {
      if (model === "lexicon") return lexiconSentiment(t);
      const r = await run({ data: { text: t } });
      if (r.error || !r.result) throw new Error(r.error ?? "Analysis failed");
      return r.result;
    },
    onSuccess: async (r, t) => {
      setResult(r);
      const saved = await saveAnalysis({ kind: "text", input_preview: t.slice(0, 240), sentiment: r.sentiment, confidence: r.confidence, model: r.model, processing_ms: r.processingMs, details: r });
      if (saved) void qc.invalidateQueries({ queryKey: ["analyses"] });
      else toast("Sign in to save this result to your history.");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Analysis failed"),
  });
  const tooShort = text.trim().length < 3;

  return (
    <div>
      <PageHeader title="Text sentiment analysis" subtitle="Paste a review, comment or any feedback. We'll classify it and show what drove the result." />
      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <GlassCard>
          <form onSubmit={(e) => { e.preventDefault(); if (!tooShort) m.mutate(text.trim()); }} className="space-y-4">
            <div>
              <Label htmlFor="txt">Your text</Label>
              <Textarea id="txt" value={text} onChange={(e) => setText(e.target.value.slice(0, 8000))} rows={9} placeholder="Type or paste text to analyze…" className="mt-2 resize-y bg-background/40" />
              <p className="mt-1 text-right text-xs text-muted-foreground">{text.length} / 8000</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {SAMPLES.map((s, i) => <Button key={i} type="button" size="sm" variant="secondary" onClick={() => setText(s)}>Sample {i + 1}</Button>)}
            </div>
            <fieldset className="flex flex-wrap gap-2">
              <legend className="mb-2 text-sm font-medium">Model</legend>
              {([["ai", "AI language model"], ["lexicon", "Lexicon baseline"]] as const).map(([v, l]) => (
                <label key={v} className={`cursor-pointer rounded-lg border px-3 py-2 text-sm ${model === v ? "border-primary bg-primary/15" : "border-border"}`}>
                  <input type="radio" name="model" value={v} checked={model === v} onChange={() => setModel(v)} className="sr-only" />{l}
                </label>
              ))}
            </fieldset>
            <Button type="submit" disabled={tooShort || m.isPending} className="w-full bg-brand shadow-glow" size="lg">
              {m.isPending ? <><Loader2 className="size-4 animate-spin" /> Analyzing…</> : <><Sparkles className="size-4" /> Analyze sentiment</>}
            </Button>
          </form>
        </GlassCard>
        <GlassCard className="min-h-80" >
          <div aria-live="polite">
            {!result && !m.isPending && <p className="py-20 text-center text-muted-foreground">Your result will appear here.</p>}
            {m.isPending && <div className="space-y-3 py-6">{[0, 1, 2, 3].map((i) => <div key={i} className="h-6 animate-pulse rounded bg-muted" />)}</div>}
            {result && !m.isPending && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <SentimentBadge value={result.sentiment} size="lg" />
                  <div className="text-right"><p className="font-display text-3xl font-semibold tabular-nums">{(result.confidence * 100).toFixed(0)}%</p><p className="text-xs text-muted-foreground">confidence</p></div>
                </div>
                <ScoreBars scores={result.scores} />
                <p className="text-sm">{result.explanation}</p>
                {result.keywords.length > 0 && <div className="flex flex-wrap gap-2">{result.keywords.map((k) => <span key={k} className="rounded-md bg-secondary px-2 py-1 text-xs">{k}</span>)}</div>}
                <p className="text-xs text-muted-foreground">{result.model} · {result.processingMs} ms</p>
              </div>
            )}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
