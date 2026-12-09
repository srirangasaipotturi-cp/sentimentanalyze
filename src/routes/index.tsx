import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, BarChart3, Brain, FileText, Mic, ScanFace, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/app/ui";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SentimentAI — Understand the Emotion Beyond Words" },
      { name: "description", content: "Analyze sentiment in text and video with AI: facial expressions, speech transcripts and multimodal fusion." },
      { property: "og:title", content: "SentimentAI — Understand the Emotion Beyond Words" },
      { property: "og:description", content: "AI sentiment analysis for text and video." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const FEATURES = [
  { icon: FileText, title: "Text sentiment", body: "Classify reviews and feedback as positive, negative or neutral with confidence scores and key phrases." },
  { icon: ScanFace, title: "Facial expressions", body: "Sample frames from a video and estimate visible expressions across seven categories." },
  { icon: Mic, title: "Speech transcription", body: "Audio is transcribed automatically and the transcript gets its own sentiment." },
  { icon: Brain, title: "Multimodal fusion", body: "Visual and speech results are combined with a documented weighted strategy." },
  { icon: BarChart3, title: "Analytics & history", body: "Track every analysis, see distributions over time and export reports." },
  { icon: Video, title: "Model comparison", body: "Compare models on a labeled set with accuracy, F1 and a confusion matrix." },
];

function Index() {
  return (
    <div>
      <section className="py-10 text-center md:py-16">
        <p className="mx-auto mb-5 inline-block rounded-full border border-border bg-secondary/60 px-4 py-1 text-xs text-muted-foreground">Text · Video · Multimodal AI</p>
        <h1 className="mx-auto max-w-4xl font-display text-4xl font-bold tracking-tight md:text-6xl">
          Understand the emotion <span className="text-gradient">beyond words</span>
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-muted-foreground">
          SentimentAI reads text, watches faces and listens to speech, then tells you how the content feels — with the confidence behind every result.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button asChild size="lg" className="bg-brand shadow-glow"><Link to="/text">Analyze text <ArrowRight className="size-4" /></Link></Button>
          <Button asChild size="lg" variant="outline"><Link to="/video">Analyze a video</Link></Button>
        </div>
      </section>
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((f) => (
          <GlassCard key={f.title} className="transition-transform hover:-translate-y-1">
            <span className="mb-4 grid size-10 place-items-center rounded-lg bg-brand"><f.icon className="size-5 text-primary-foreground" aria-hidden="true" /></span>
            <h2 className="font-display text-lg font-semibold">{f.title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{f.body}</p>
          </GlassCard>
        ))}
      </section>
    </div>
  );
}
