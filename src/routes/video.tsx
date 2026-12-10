import { createFileRoute, useHydrated } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { CheckCircle2, Download, Loader2, Upload, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { GlassCard, PageHeader, ScoreBars, SentimentBadge } from "@/components/app/ui";
import { analyzeVideo, type VideoAnalysis } from "@/lib/sentiment.functions";
import { EXPRESSIONS } from "@/lib/sentiment";
import { extractAudio } from "@/lib/audio";
import { extractFrames } from "@/lib/frames";
import { saveAnalysis } from "@/lib/history";
import { EXPRESSION_COLORS } from "@/lib/palette";
import { isAudioUpload, MAX_MEDIA_MB, mediaUploadError } from "@/lib/media-upload";

export const Route = createFileRoute("/video")({
  head: () => ({
    meta: [
      { title: "Video & MP3 Sentiment Analysis — SentimentAI" },
      { name: "description", content: "Upload video or MP3 audio to transcribe speech and analyze sentiment. Videos also include facial expressions." },
      { property: "og:title", content: "Video & MP3 Sentiment Analysis — SentimentAI" },
      { property: "og:description", content: "Analyze video expressions and speech, or transcribe and score MP3 audio." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: VideoPage,
});

const MAX_MB = MAX_MEDIA_MB;
// Above this the raw file can't be handed to the speech service, so its audio track is read instead.
const MAX_SPEECH_MB = 25;
const STEPS = ["Reading video", "Sampling frames", "Analyzing faces & transcribing speech", "Fusing results"];

function VideoPage() {
  const hydrated = useHydrated();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [frames, setFrames] = useState<{ dataUrl: string; timeSec: number }[]>([]);
  const [step, setStep] = useState(-1);
  const [result, setResult] = useState<VideoAnalysis | null>(null);
  const run = useServerFn(analyzeVideo);
  const qc = useQueryClient();
  const audioOnly = file ? isAudioUpload(file.name) : false;
  const steps = audioOnly ? ["Reading MP3", "Preparing audio", "Transcribing & analyzing speech", "Fusing results"] : STEPS;

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  function pick(f: File | undefined) {
    if (!f) return;
    const error = mediaUploadError(f);
    if (error) { toast.error(error); return; }
    setFile(f); setResult(null); setFrames([]); setStep(-1);
    setPreview(URL.createObjectURL(f));
  }

  async function analyze() {
    if (!file) return;
    try {
      setStep(0); setResult(null);
      setStep(1);
      const fr = audioOnly ? [] : await extractFrames(file, 8);
      setFrames(fr);
      setStep(2);
      const fd = new FormData();
      fd.append("frames", JSON.stringify(fr));
      const clip = await extractAudio(file);
      if (audioOnly && !clip) throw new Error("This MP3 couldn't be read. Please choose a valid MP3 recording and try again.");
      if (clip) fd.append("audio", clip.blob, "audio.wav");
      else if (file.size <= MAX_SPEECH_MB * 1024 * 1024) fd.append("video", file);
      const r = await run({ data: fd });
      if (r.error || !r.result) throw new Error(r.error ?? "Analysis failed");
      setStep(3);
      setResult(r.result);
      setStep(4);
      if (clip?.trimmed) toast(`Speech is read from the first ${Math.round(clip.seconds / 60)} minutes of this recording.`);
      else if (!clip && file.size > MAX_SPEECH_MB * 1024 * 1024) toast("This browser couldn't read the audio track, and the file is too large to transcribe whole, so the result uses facial expressions only.");
      const saved = await saveAnalysis({ kind: "video", input_preview: file.name, sentiment: r.result.fusion.sentiment, confidence: r.result.fusion.confidence, model: "Multimodal fusion", processing_ms: r.result.processingMs, details: r.result });
      if (saved) void qc.invalidateQueries({ queryKey: ["analyses"] });
      else toast("Sign in to save this result to your history.");
    } catch (e) {
      setStep(-1);
      toast.error(e instanceof Error ? e.message : "Analysis failed");
    }
  }

  const busy = step >= 0 && step < 4;
  const counts = EXPRESSIONS.map((e) => ({ name: e, count: result?.frames.filter((f) => f.expression === e).length ?? 0 }));

  function downloadReport() {
    if (!result || !file) return;
    const blob = new Blob([JSON.stringify({ file: file.name, analyzedAt: new Date().toISOString(), ...result }, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `sentiment-report-${Date.now()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  return (
    <div>
      <PageHeader title="Video & MP3 sentiment analysis" subtitle="Upload a video or MP3 up to 500 MB. Speech is transcribed from the first 10 minutes. Videos also include facial-expression analysis; MP3 files use speech only." />
      <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        <GlassCard className="space-y-4">
          <label
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); if (hydrated && !busy) pick(e.dataTransfer.files[0]); }}
            className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border p-8 text-center transition-colors hover:border-primary">
            <Upload className="size-8 text-primary" aria-hidden="true" />
            <span className="font-medium">{file ? file.name : "Drop a video or MP3 here or click to choose"}</span>
            <span className="text-xs text-muted-foreground">MP4, MOV, AVI or MP3 · up to {MAX_MB} MB</span>
            <input type="file" aria-label="Choose video or MP3" disabled={!hydrated || busy} accept="video/mp4,video/quicktime,video/x-msvideo,audio/mpeg,.mp4,.mov,.avi,.mp3" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
          </label>
          {preview && (audioOnly ? <audio src={preview} controls className="w-full" aria-label="MP3 preview" /> : <video src={preview} controls className="aspect-video w-full rounded-lg bg-background" />)}
          <Button onClick={analyze} disabled={!file || busy} size="lg" className="w-full bg-brand shadow-glow">
            {busy ? <><Loader2 className="size-4 animate-spin" /> Analyzing…</> : audioOnly ? "Analyze MP3" : "Analyze video"}
          </Button>
        </GlassCard>
        <GlassCard>
          <h2 className="mb-4 font-display text-lg font-semibold">Progress</h2>
          <ol className="space-y-3" aria-live="polite">
            {steps.map((s, i) => (
              <li key={s} className="flex items-center gap-3 text-sm">
                {step > i ? <CheckCircle2 className="size-5 text-positive" aria-hidden="true" /> : step === i ? <Loader2 className="size-5 animate-spin text-primary" aria-hidden="true" /> : <span className="size-5 rounded-full border border-border" />}
                <span className={step >= i ? "" : "text-muted-foreground"}>{s}</span>
              </li>
            ))}
          </ol>
          {frames.length > 0 && (
            <div className="mt-6 grid grid-cols-4 gap-2">
              {frames.map((f, i) => {
                const fr = result?.frames[i];
                return (
                  <figure key={i} className="overflow-hidden rounded-md border border-border">
                    <img src={f.dataUrl} alt={`Frame at ${f.timeSec}s`} className="aspect-video w-full object-cover" />
                    <figcaption className="px-1.5 py-1 text-[10px] text-muted-foreground">
                      {f.timeSec}s · {fr ? (fr.faceDetected ? `${fr.expression} ${(fr.confidence * 100).toFixed(0)}%` : "no face") : "…"}
                    </figcaption>
                  </figure>
                );
              })}
            </div>
          )}
        </GlassCard>
      </div>

      {result && (
        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          <GlassCard className="space-y-4 lg:col-span-1">
            <div className="flex items-center justify-between"><h2 className="font-display text-lg font-semibold">Overall</h2><Button size="sm" variant="outline" onClick={downloadReport}><Download className="size-4" /> Report</Button></div>
            <div className="flex items-center justify-between">
              <SentimentBadge value={result.fusion.sentiment} size="lg" />
              <span className="font-display text-3xl font-semibold tabular-nums">{(result.fusion.confidence * 100).toFixed(0)}%</span>
            </div>
            <ScoreBars scores={result.fusion.scores} />
            <p className="text-sm">{result.fusion.explanation}</p>
            <ul className="space-y-1 text-sm">
              <li className="flex items-center gap-2">{result.fusion.usedVisual ? <CheckCircle2 className="size-4 text-positive" /> : <XCircle className="size-4 text-negative" />} Visual branch {audioOnly ? "not applicable (MP3)" : result.fusion.usedVisual ? "used" : "unavailable"}</li>
              <li className="flex items-center gap-2">{result.fusion.usedSpeech ? <CheckCircle2 className="size-4 text-positive" /> : <XCircle className="size-4 text-negative" />} Speech branch {result.fusion.usedSpeech ? "used" : "unavailable"}</li>
            </ul>
            <p className="text-xs text-muted-foreground">Processed in {(result.processingMs / 1000).toFixed(1)} s</p>
          </GlassCard>
          <GlassCard className="lg:col-span-1">
            <h2 className="mb-4 font-display text-lg font-semibold">Facial expressions</h2>
            {audioOnly ? <p className="text-sm text-muted-foreground">Facial expressions are not analyzed for MP3 files. This result is based on speech only.</p> : <><div className="h-56">
              <ResponsiveContainer>
                <BarChart data={counts} layout="vertical" margin={{ left: 10 }}>
                  <CartesianGrid stroke="var(--border)" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} stroke="var(--muted-foreground)" fontSize={12} />
                  <YAxis type="category" dataKey="name" stroke="var(--muted-foreground)" fontSize={12} width={70} />
                  <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 }} />
                  <Bar dataKey="count" radius={4}>{counts.map((c) => <Cell key={c.name} fill={EXPRESSION_COLORS[c.name]} />)}</Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Faces found in {result.frames.filter((f) => f.faceDetected).length} of {result.frames.length} frames. Expressions are estimates of what is visible, not of how someone actually feels.</p></>}
          </GlassCard>
          <GlassCard className="space-y-3 lg:col-span-1">
            <h2 className="font-display text-lg font-semibold">Speech</h2>
            {result.speech ? <div className="flex items-center gap-3"><SentimentBadge value={result.speech.sentiment} /><span className="text-sm text-muted-foreground">{(result.speech.confidence * 100).toFixed(0)}% confidence</span></div> : <p className="text-sm text-muted-foreground">No usable speech was detected.</p>}
            {result.speech && (
              <div className="space-y-3">
                <ScoreBars scores={result.speech.scores} />
                {result.speech.explanation && <p className="text-sm">{result.speech.explanation}</p>}
                {result.speech.keywords.length > 0 && <div className="flex flex-wrap gap-2">{result.speech.keywords.map((k) => <span key={k} className="rounded-md bg-secondary px-2 py-1 text-xs">{k}</span>)}</div>}
              </div>
            )}
            {result.transcript && <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Transcript</p>}
            {result.transcript && <blockquote className="max-h-56 overflow-y-auto rounded-lg bg-background/40 p-3 text-sm italic">"{result.transcript}"</blockquote>}
          </GlassCard>
        </div>
      )}
    </div>
  );
}
