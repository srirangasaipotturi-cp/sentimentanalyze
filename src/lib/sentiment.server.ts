import { z } from "zod";
import type { Expression, FrameResult, Sentiment, TextResult } from "./sentiment";

const MODEL = "gpt-4o-mini";

type Input = Array<{ role: "system" | "user"; content: string | Array<{ type: "text"; text: string } | { type: "image_url"; image_url: { url: string; detail: "low" } }> }>;

class OpenAIError extends Error {
  constructor(readonly httpStatus: number, readonly code: string) {
    super("OpenAI request failed");
  }
}

async function openaiRequest(path: string, body: string | FormData): Promise<unknown> {
  const key = process.env["OPENAI_API_KEY"];
  if (!key) throw new OpenAIError(503, "missing_api_key");
  const response = await fetch(`https://api.openai.com/v1/${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, ...(typeof body === "string" ? { "Content-Type": "application/json" } : {}) },
    body,
    signal: AbortSignal.timeout(120_000),
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => null) as { error?: { code?: string } } | null;
    throw new OpenAIError(response.status, payload?.error?.code ?? "request_failed");
  }
  return response.json();
}

async function streamJson(input: Input, name: string, schema: Record<string, unknown>): Promise<unknown> {
  const response = await openaiRequest("chat/completions", JSON.stringify({
    model: MODEL, messages: input,
    response_format: { type: "json_schema", json_schema: { name, schema, strict: true } },
  })) as { choices?: Array<{ message?: { content?: string | null; refusal?: string | null } }> };
  const message = response.choices?.[0]?.message;
  if (message?.refusal || !message?.content) throw new Error("OpenAI returned no analysis");
  return JSON.parse(message.content);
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
  ));
  const parsed = z.object({ sentiment: z.enum(["positive", "negative", "neutral"]), positive: z.number().min(0), negative: z.number().min(0), neutral: z.number().min(0), keywords: z.array(z.string()), explanation: z.string() }).parse(r);
  const sum = parsed.positive + parsed.negative + parsed.neutral || 1;
  const scores = { positive: parsed.positive / sum, negative: parsed.negative / sum, neutral: parsed.neutral / sum };
  return { sentiment: parsed.sentiment, confidence: scores[parsed.sentiment], scores, keywords: parsed.keywords, explanation: parsed.explanation, model: "SentimentAI language model", processingMs: Date.now() - t0 };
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
  const content: Exclude<Input[number]["content"], string> = [
    { type: "text", text: `These are ${frames.length} frames sampled from one video, in order. For each frame, say whether a human face is clearly visible and estimate the visible facial expression (happy, sad, angry, surprised, fearful, disgusted, neutral) with a confidence 0-1. If no face, expression is "none" and confidence 0. Return JSON.` },
    ...frames.map((f) => ({ type: "image_url" as const, image_url: { url: f.dataUrl, detail: "low" as const } })),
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
    const body = new FormData();
    body.set("model", "gpt-4o-mini-transcribe");
    body.set("file", file);
    body.set("response_format", "json");
    const r = z.object({ text: z.string() }).parse(await openaiRequest("audio/transcriptions", body));
    return r.text.trim();
  } catch (e) {
    if (e instanceof OpenAIError && e.code !== "missing_api_key") {
      console.error("transcription failed", e.code, e.httpStatus);
      return "";
    }
    throw e;
  }
}

export function friendlyError(e: unknown): string {
  if (e instanceof OpenAIError) {
    console.error("AI error", e.code, e.httpStatus);
    if (e.code === "missing_api_key") return "OpenAI is not configured. Set OPENAI_API_KEY on the server and try again.";
    if (e.httpStatus === 402 || e.code === "insufficient_quota") return "OpenAI quota is used up. Check your OpenAI billing and try again.";
    if (e.httpStatus === 429) return "Too many requests right now. Please wait a moment and try again.";
    return "The AI service couldn't complete this analysis. Please try again.";
  }
  console.error(e);
  return "Something went wrong during analysis. Please try again.";
}
