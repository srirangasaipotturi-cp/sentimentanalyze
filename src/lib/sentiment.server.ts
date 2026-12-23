import type { Expression, FrameResult, Sentiment, TextResult } from "./sentiment";

const OPENAI_API_URL = "https://api.openai.com/v1";
const MODEL = "gpt-4o-mini";
// gpt-4o-mini handles text and images; file transcription uses OpenAI's current speech model.
const TRANSCRIPTION_MODEL = "gpt-transcribe";

type InputText = { type: "input_text"; text: string };
type InputImage = { type: "input_image"; image_url: string; detail: "low" };
type Input = Array<{ role: "system" | "user"; content: string | Array<InputText | InputImage> }>;

type OpenAIResponse = {
  status?: string;
  error?: { code?: string | null } | null;
  output?: Array<{
    type?: string;
    content?: Array<{ type?: string; text?: string; refusal?: string }>;
  }>;
};

export class OpenAIError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status = 0, code = "openai_error") {
    super(message);
    this.name = "OpenAIError";
    this.status = status;
    this.code = code;
  }
}

function apiKey(): string {
  const key = process.env["OPENAI_API_KEY"]?.trim();
  if (!key) throw new OpenAIError("OPENAI_API_KEY is not configured", 500, "missing_api_key");
  return key;
}

async function decodeResponse(response: Response): Promise<unknown> {
  const body = await response.text();
  let payload: unknown;
  try {
    payload = JSON.parse(body);
  } catch {
    throw new OpenAIError("OpenAI returned an invalid response", response.ok ? 502 : response.status, "invalid_response");
  }

  if (!response.ok) {
    const error = (payload as { error?: { code?: unknown } }).error;
    const code = typeof error?.code === "string" ? error.code : "http_error";
    throw new OpenAIError(`OpenAI request failed with HTTP ${response.status}`, response.status, code);
  }
  return payload;
}

async function callOpenAI(path: string, body: BodyInit, contentType?: string): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(`${OPENAI_API_URL}${path}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey()}`,
        ...(contentType ? { "Content-Type": contentType } : {}),
      },
      body,
    });
  } catch (error) {
    if (error instanceof OpenAIError) throw error;
    throw new OpenAIError("Could not reach OpenAI", 0, "network_error");
  }
  return decodeResponse(response);
}

function responseText(payload: unknown): string {
  const response = payload as OpenAIResponse;
  if (response.status !== "completed" || response.error) {
    throw new OpenAIError("OpenAI did not complete the analysis", 502, response.error?.code ?? response.status ?? "incomplete_response");
  }

  const content = (response.output ?? []).filter((item) => item.type === "message").flatMap((item) => item.content ?? []);
  if (content.some((item) => item.type === "refusal" || item.refusal)) {
    throw new OpenAIError("OpenAI refused the analysis", 422, "refusal");
  }
  const text = content.filter((item) => item.type === "output_text" && typeof item.text === "string").map((item) => item.text).join("");
  if (!text) throw new OpenAIError("OpenAI returned an empty response", 502, "empty_response");
  return text;
}

async function generateJson(input: Input, name: string, schema: Record<string, unknown>): Promise<unknown> {
  const payload = await callOpenAI(
    "/responses",
    JSON.stringify({ model: MODEL, input, text: { format: { type: "json_schema", name, schema, strict: true } } }),
    "application/json",
  );
  try {
    return JSON.parse(responseText(payload));
  } catch (error) {
    if (error instanceof OpenAIError) throw error;
    throw new OpenAIError("OpenAI returned invalid JSON", 502, "invalid_json");
  }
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
  const r = (await generateJson(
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
  const r = (await generateJson(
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
  const content: Array<InputText | InputImage> = [
    { type: "input_text", text: `These are ${frames.length} frames sampled from one video, in order. For each frame, say whether a human face is clearly visible and estimate the visible facial expression (happy, sad, angry, surprised, fearful, disgusted, neutral) with a confidence 0-1. If no face, expression is "none" and confidence 0. Return JSON.` },
    ...frames.map((f) => ({ type: "input_image" as const, image_url: f.dataUrl, detail: "low" as const })),
  ];
  const r = (await generateJson(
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
  // Send a named file with a supported type. MOV shares MP4's container family, so it is sent as MP4.
  const ext = /\.wav$/i.test(name) ? "wav" : /\.webm$/i.test(name) ? "webm" : "mp4";
  const file = new File([blob], `audio.${ext}`, { type: ext === "wav" ? "audio/wav" : `video/${ext}` });
  const form = new FormData();
  form.append("file", file);
  form.append("model", TRANSCRIPTION_MODEL);
  form.append("response_format", "json");

  try {
    const r = (await callOpenAI("/audio/transcriptions", form)) as { text?: unknown };
    return typeof r.text === "string" ? r.text.trim() : "";
  } catch (error) {
    if (error instanceof OpenAIError) {
      console.error("transcription failed", error.code, error.status);
      if (error.code === "missing_api_key") throw error;
      return "";
    }
    throw error;
  }
}

export function friendlyError(error: unknown): string {
  if (error instanceof OpenAIError) {
    console.error("AI error", error.code, error.status);
    if (error.code === "missing_api_key") return "AI analysis is not configured on this deployment. Please contact the site owner.";
    if (error.status === 401 || error.status === 403) return "The AI service credentials were rejected. Please contact the site owner.";
    if (error.status === 402) return "The AI service billing needs attention. Please contact the site owner.";
    if (error.status === 429) return "Too many requests right now. Please wait a moment and try again.";
    return "The AI service couldn't complete this analysis. Please try again.";
  }
  console.error(error);
  return "Something went wrong during analysis. Please try again.";
}
