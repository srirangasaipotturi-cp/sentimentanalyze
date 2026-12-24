import { streamResponse, transcribeAudio, GatewayError } from "@lovable.dev/ai-gateway";
import type { Expression, FrameResult, Sentiment, TextResult } from "./sentiment";

const MODEL = "openai/gpt-6.1-sol" as const;

type Input = NonNullable<Parameters<typeof streamResponse<typeof MODEL>>[0]["input"]>;

async function streamJson(input: Input, name: string, schema: Record<string, unknown>): Promise<unknown> {
  const stream = await streamResponse({ model: MODEL, input, text: { format: { type: "json_schema", name, schema, strict: true } } });
  let out = "";
  for await (const ev of stream) {
    if (ev.type === "response.output_text.delta") out += ev.delta;
  }
  return JSON.parse(out);
}

const textSchema = {
  type: "object",
  additionalProperties: false,
  required: ["sentiment", "positive", "negative", "neutral", "keywords", "explanation"],
  properties: {
    sentiment: { type: "string", enum: ["positive", "negative", "neutral"] },
    positive: { type: "number" },
    negative: { type: "number" },
    neutral: { type: "number" },
    keywords: { type: "array", items: { type: "string" } },
    explanation: { type: "string" },
  },
};

export async function classifyText(text: string): Promise<TextResult> {
  const t0 = Date.now();
  const r = (await streamJson(
    [
      { role: "system", content: "You are a sentiment classifier. Classify the text as positive, negative or neutral. Neutral means factual or no clear opinion. Give probabilities that sum to 1, up to 6 key words or phrases from the text that drove the decision, and a one-sentence explanation. Return JSON." },
      { role: "user", content: text.slice(0, 8000) },
    ],
    "sentiment",
    textSchema,
  )) as { sentiment: Sentiment; positive: number; negative: number; neutral: number; keywords: string[]; explanation: string };
  const sum = r.positive + r.negative + r.neutral || 1;
  const scores = { positive: r.positive / sum, negative: r.negative / sum, neutral: r.neutral / sum };
  return { sentiment: r.sentiment, confidence: scores[r.sentiment], scores, keywords: r.keywords, explanation: r.explanation, model: "SentimentAI language model", processingMs: Date.now() - t0 };
}

export async function classifyBatch(texts: string[]): Promise<Sentiment[]> {
  const r = (await streamJson(
    [
      { role: "system", content: "Classify each numbered text as positive, negative or neutral (neutral = factual / no opinion). Return JSON with labels in the same order." },
      { role: "user", content: texts.map((t, i) => `${i + 1}. ${t}`).join("\n") },
    ],
    "batch",
    { type: "object", additionalProperties: false, required: ["labels"], properties: { labels: { type: "array", items: { type: "string", enum: ["positive", "negative", "neutral"] } } } },
  )) as { labels: Sentiment[] };
  return r.labels;
}

export async function analyzeFrames(frames: { dataUrl: string; timeSec: number }[]): Promise<FrameResult[]> {
  if (frames.length === 0) return [];
  const content: Array<{ type: "input_text"; text: string } | { type: "input_image"; image_url: string; detail: "low" }> = [
    { type: "input_text", text: `These are ${frames.length} frames sampled from one video, in order. For each frame, say whether a human face is clearly visible and estimate the visible facial expression (happy, sad, angry, surprised, fearful, disgusted, neutral) with a confidence 0-1. If no face, expression is "none" and confidence 0. Return JSON.` },
    ...frames.map((f) => ({ type: "input_image" as const, image_url: f.dataUrl, detail: "low" as const })),
  ];
  const r = (await streamJson(
    [{ role: "user", content }],
    "frames",
    {
      type: "object", additionalProperties: false, required: ["frames"],
      properties: { frames: { type: "array", items: { type: "object", additionalProperties: false, required: ["face", "expression", "confidence"], properties: { face: { type: "boolean" }, expression: { type: "string", enum: ["happy", "sad", "angry", "surprised", "fearful", "disgusted", "neutral", "none"] }, confidence: { type: "number" } } } } },
    },
  )) as { frames: { face: boolean; expression: Expression | "none"; confidence: number }[] };
  return frames.map((f, i) => {
    const a = r.frames[i];
    const ok = !!a && a.face && a.expression !== "none";
    return { index: i, timeSec: f.timeSec, faceDetected: ok, expression: ok ? (a.expression as Expression) : null, confidence: ok ? Math.min(1, Math.max(0, a.confidence)) : 0 };
  });
}

export async function transcribe(blob: Blob, name = "video.mp4"): Promise<string> {
  // The transcription service rejects a bare Blob; send a named file with a supported type.
  // MOV shares MP4's container family, so it is sent as MP4.
  const ext = /\.wav$/i.test(name) ? "wav" : /\.webm$/i.test(name) ? "webm" : "mp4";
  const file = new File([blob], `audio.${ext}`, { type: ext === "wav" ? "audio/wav" : `video/${ext}` });
  try {
    const r = await transcribeAudio({ model: "openai/gpt-transcribe", file, response_format: "json" });
    return (typeof r === "string" ? r : r.text ?? "").trim();
  } catch (e) {
    if (e instanceof GatewayError) {
      console.error("transcription failed", e.code, e.httpStatus);
      return "";
    }
    throw e;
  }
}

export function friendlyError(e: unknown): string {
  if (e instanceof GatewayError) {
    console.error("AI error", e.code, e.httpStatus);
    if (e.httpStatus === 402) return "AI credits are used up. Add credits in your workspace and try again.";
    if (e.httpStatus === 429) return "Too many requests right now. Please wait a moment and try again.";
    return "The AI service couldn't complete this analysis. Please try again.";
  }
  console.error(e);
  return "Something went wrong during analysis. Please try again.";
}
