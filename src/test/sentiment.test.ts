import { describe, expect, it } from "vitest";
import { computeMetrics, fuse, type FrameResult, type TextResult } from "@/lib/sentiment";

const speech: TextResult = { sentiment: "negative", confidence: 0.9, scores: { positive: 0.05, negative: 0.9, neutral: 0.05 }, keywords: [], explanation: "", model: "x", processingMs: 0 };
const happy: FrameResult[] = [0, 1].map((i) => ({ index: i, timeSec: i, faceDetected: true, expression: "happy", confidence: 0.9 }));
const noFace: FrameResult[] = [{ index: 0, timeSec: 0, faceDetected: false, expression: null, confidence: 0 }];

describe("multimodal fusion", () => {
  it("is undetermined when neither branch is usable", () => expect(fuse(noFace, null).sentiment).toBe("undetermined"));
  it("uses visual only when speech is missing", () => { const r = fuse(happy, null); expect(r.sentiment).toBe("positive"); expect(r.usedSpeech).toBe(false); });
  it("uses speech only when no face", () => { const r = fuse(noFace, speech); expect(r.sentiment).toBe("negative"); expect(r.usedVisual).toBe(false); });
  it("combines both when available", () => { const r = fuse(happy, speech); expect(r.usedVisual && r.usedSpeech).toBe(true); });
});

describe("metrics", () => {
  it("perfect predictions give accuracy 1", () => expect(computeMetrics(["positive", "negative"], ["positive", "negative"]).accuracy).toBe(1));
});
