import { z } from "zod";
import type { Expression, FrameResult, Sentiment, TextResult } from "./sentiment";

const MODEL = "gemini-3.5-flash-lite";
type GeminiPart = { text: string } | { inlineData: { mimeType: string; data: string } };

class GeminiError extends Error {
  constructor(readonly httpStatus: number, readonly code: string) {
    super("Gemini request failed");
  }
}

async function geminiRequest(parts: GeminiPart[], options: { json?: boolean; maxOutputTokens?: number } = {}): Promise<string> {
  const key = process.env["GEMINI_API_KEY"];
  if (!key) throw new GeminiError(503, "missing_api_key");

  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      contents: [{ role: "user", parts }],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: options.maxOutputTokens ?? 2048,
        ...(options.json ? { responseMimeType: "application/json" } : {}),
      },
    }),
    signal: AbortSignal.timeout(120_000),
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => null) as { error?: { status?: string; message?: string } } | null;
    const code = payload?.error?.status ?? (response.status === 429 ? "RESOURCE_EXHAUSTED" : "request_failed");
    console.error("Gemini API error", code, response.status, payload?.error?.message);
    throw new GeminiError(response.status, code);
  }

  const payload = await response.json() as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> }; finishReason?: string }>;
  };
  const candidate = payload.candidates?.[0];
  const result = candidate?.content?.parts?.map(part => part.text ?? "").join("").trim();
  if (!result) throw new Error("Gemini returned no analysis");
  return result;
}

async function geminiJson<T>(prompt: string, schema: z.ZodType<T>, extras: GeminiPart[] = []): Promise<T> {
  const raw = await geminiRequest([{ text: prompt }, ...extras], { json: true });
  return schema.parse(JSON.parse(raw));
}

const sentimentSchema = z.object({
  sentiment: z.enum(["positive", "negative", "neutral"]),
  positive: z.number().min(0),
  negative: z.number().min(0),
  neutral: z.number().min(0),
  keywords: z.array(z.string()),
  explanation: z.string(),
});

export async function classifyText(text: string): Promise<TextResult> {
  const t0 = Date.now();
  const parsed = await geminiJson(
    `Classify the sentiment of this text as positive, negative, or neutral. Neutral means factual or no clear opinion. Give positive, negative, and neutral probabilities that sum to 1, up to 6 keywords or phrases from the text, and a one-sentence explanation. Return only JSON with keys sentiment, positive, negative, neutral, keywords, explanation. Text: ${text.slice(0, 8000)}`,
    sentimentSchema,
  );
  const sum = parsed.positive + parsed.negative + parsed.neutral || 1;
  const scores = { positive: parsed.positive / sum, negative: parsed.negative / sum, neutral: parsed.neutral / sum };
  return {
    sentiment: parsed.sentiment,
    confidence: scores[parsed.sentiment],
    scores,
    keywords: parsed.keywords,
    explanation: parsed.explanation,
    model: "Gemini 2.5 Flash",
    processingMs: Date.now() - t0,
  };
}

export async function classifyBatch(texts: string[]): Promise<Sentiment[]> {
  const schema = z.object({ labels: z.array(z.enum(["positive", "negative", "neutral"])) });
  const result = await geminiJson(
    `Classify each numbered text as positive, negative, or neutral (neutral means factual/no opinion). Return only JSON with a labels array in the same order. Texts:\n${texts.map((t, i) => `${i + 1}. ${t}`).join("\n")}`,
    schema,
  );
  return result.labels;
}

export async function analyzeFrames(frames: { dataUrl: string; timeSec: number }[]): Promise<FrameResult[]> {
  if (frames.length === 0) return [];
  const schema = z.object({
    frames: z.array(z.object({
      face: z.boolean(),
      expression: z.enum(["happy", "sad", "angry", "surprised", "fearful", "disgusted", "neutral", "none"]),
      confidence: z.number(),
    })),
  });
  const images: GeminiPart[] = frames.map(frame => {
    const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(frame.dataUrl);
    if (!match) throw new Error("Invalid image frame data");
    return { inlineData: { mimeType: match[1], data: match[2] } };
  });
  const result = await geminiJson(
    `These are ${frames.length} video frames in order. For each frame, say whether a human face is clearly visible and estimate the visible facial expression (happy, sad, angry, surprised, fearful, disgusted, neutral). If no face, expression is "none" and confidence 0. Return only JSON with a frames array; each item must have face (boolean), expression, confidence (0 to 1).`,
    schema,
    images,
  );
  return frames.map((frame, i) => {
    const item = result.frames[i];
    const detected = !!item && item.face && item.expression !== "none";
    return {
      index: i,
      timeSec: frame.timeSec,
      faceDetected: detected,
      expression: detected ? item.expression as Expression : null,
      confidence: detected ? Math.min(1, Math.max(0, item.confidence)) : 0,
    };
  });
}

export async function transcribe(blob: Blob, name = "audio.mp3"): Promise<string> {
  const ext = /\.wav$/i.test(name) ? "wav" : /\.webm$/i.test(name) ? "webm" : /\.ogg$/i.test(name) ? "ogg" : "mp3";
  const mimeType = ext === "wav" ? "audio/wav" : ext === "webm" ? "audio/webm" : ext === "ogg" ? "audio/ogg" : "audio/mpeg";
  const bytes = Buffer.from(await blob.arrayBuffer()).toString("base64");
  try {
    return (await geminiRequest([
      { text: "Transcribe the spoken words in this audio accurately. Return only the transcript, with no introduction or commentary." },
      { inlineData: { mimeType, data: bytes } },
    ], { maxOutputTokens: 4096 })).trim();
  } catch (error) {
    console.error("Gemini transcription failed", error);
    return "";
  }
}

export function friendlyError(error: unknown): string {
  if (error instanceof GeminiError) {
    console.error("Gemini error", error.code, error.httpStatus);
    if (error.code === "missing_api_key") return "Gemini is not configured. Set GEMINI_API_KEY on the server and try again.";
    if (error.httpStatus === 429 || error.code === "RESOURCE_EXHAUSTED") return "Gemini free usage limit reached. Please wait for the limit to reset and try again.";
    if (error.httpStatus === 401 || error.httpStatus === 403) return "Gemini API key is invalid or does not have access. Check your Gemini API key in Render.";
    return "Gemini couldn't complete this analysis. Please try again.";
  }
  console.error(error);
  return "Something went wrong during analysis. Please try again.";
}
