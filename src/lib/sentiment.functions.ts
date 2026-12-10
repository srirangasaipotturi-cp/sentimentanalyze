import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { fuse, type FrameResult, type FusionResult, type Sentiment, type TextResult } from "./sentiment";
import { analyzeFrames, classifyBatch, classifyText, friendlyError, transcribe } from "./sentiment.server";

export const analyzeText = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ text: z.string().trim().min(3).max(8000) }).parse(d))
  .handler(async ({ data }): Promise<{ result: TextResult | null; error: string | null }> => {
    try { return { result: await classifyText(data.text), error: null }; }
    catch (e) { return { result: null, error: friendlyError(e) }; }
  });

export const evaluateAiModel = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ texts: z.array(z.string().max(500)).min(1).max(30) }).parse(d))
  .handler(async ({ data }): Promise<{ labels: Sentiment[] | null; ms: number; error: string | null }> => {
    const t0 = Date.now();
    try { return { labels: await classifyBatch(data.texts), ms: Date.now() - t0, error: null }; }
    catch (e) { return { labels: null, ms: 0, error: friendlyError(e) }; }
  });

export interface VideoAnalysis { frames: FrameResult[]; transcript: string; speech: TextResult | null; fusion: FusionResult; processingMs: number }

const MAX_VIDEO = 25 * 1024 * 1024;
const frameSchema = z.array(z.object({ dataUrl: z.string().startsWith("data:image/").max(400_000), timeSec: z.number() })).max(12);

export const analyzeVideo = createServerFn({ method: "POST" })
  .inputValidator((d) => {
    if (!(d instanceof FormData)) throw new Error("Expected form data");
    const video = d.get("video");
    const frames = frameSchema.parse(JSON.parse(String(d.get("frames") ?? "[]")));
    return { name: video instanceof File ? video.name : "video.mp4", video: video instanceof Blob && video.size > 0 && video.size <= MAX_VIDEO ? video : null, frames };
  })
  .handler(async ({ data }): Promise<{ result: VideoAnalysis | null; error: string | null }> => {
    const t0 = Date.now();
    try {
      const [frames, transcript] = await Promise.all([
        analyzeFrames(data.frames),
        data.video ? transcribe(data.video, data.name) : Promise.resolve(""),
      ]);
      const speech = transcript.split(/\s+/).filter(Boolean).length >= 3 ? await classifyText(transcript) : null;
      return { result: { frames, transcript, speech, fusion: fuse(frames, speech), processingMs: Date.now() - t0 }, error: null };
    } catch (e) {
      return { result: null, error: friendlyError(e) };
    }
  });
