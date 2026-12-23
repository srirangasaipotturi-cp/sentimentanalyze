import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { analyzeFrames, classifyText, friendlyError, transcribe } from "@/lib/sentiment.server";

function apiResponse(payload: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(payload),
  } as Response;
}

function completedResponse(result: unknown): Response {
  return apiResponse({
    status: "completed",
    error: null,
    output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify(result) }] }],
  });
}

describe("server-side OpenAI integration", () => {
  beforeEach(() => vi.stubEnv("OPENAI_API_KEY", "test-openai-key"));
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("uses gpt-4o-mini and preserves the text result contract", async () => {
    const fetchMock = vi.fn().mockResolvedValue(completedResponse({
      sentiment: "positive",
      positive: 2,
      negative: 1,
      neutral: 1,
      keywords: ["loved"],
      explanation: "The review expresses enjoyment.",
    }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await classifyText("I loved it");

    expect(result).toMatchObject({
      sentiment: "positive",
      confidence: 0.5,
      scores: { positive: 0.5, negative: 0.25, neutral: 0.25 },
      keywords: ["loved"],
      explanation: "The review expresses enjoyment.",
      model: "SentimentAI language model",
    });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.openai.com/v1/responses");
    expect(init.headers).toMatchObject({ Authorization: "Bearer test-openai-key", "Content-Type": "application/json" });
    const body = JSON.parse(init.body as string);
    expect(body.model).toBe("gpt-4o-mini");
    expect(body.text.format).toMatchObject({ type: "json_schema", name: "sentiment", strict: true });
  });

  it("sends sampled frames as images and maps expression results", async () => {
    const fetchMock = vi.fn().mockResolvedValue(completedResponse({ frames: [{ face: true, expression: "happy", confidence: 0.8 }] }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await analyzeFrames([{ dataUrl: "data:image/jpeg;base64,abc", timeSec: 1.5 }]);

    expect(result).toEqual([{ index: 0, timeSec: 1.5, faceDetected: true, expression: "happy", confidence: 0.8 }]);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(init.body as string);
    expect(body.model).toBe("gpt-4o-mini");
    expect(body.input[0].content[1]).toEqual({ type: "input_image", image_url: "data:image/jpeg;base64,abc", detail: "low" });
  });

  it("transcribes a named audio file through OpenAI", async () => {
    const fetchMock = vi.fn().mockResolvedValue(apiResponse({ text: "  A transcript  " }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(transcribe(new Blob(["audio"], { type: "audio/wav" }), "audio.wav")).resolves.toBe("A transcript");

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.openai.com/v1/audio/transcriptions");
    const body = init.body as FormData;
    expect(body.get("model")).toBe("gpt-transcribe");
    expect(body.get("response_format")).toBe("json");
    expect((body.get("file") as File).name).toBe("audio.wav");
  });

  it("keeps rate-limit errors friendly and never sends a missing key", async () => {
    const fetchMock = vi.fn().mockResolvedValue(apiResponse({ error: { code: "rate_limit_exceeded" } }, 429));
    vi.stubGlobal("fetch", fetchMock);
    const error = await classifyText("A valid review").catch((caught: unknown) => caught);
    expect(friendlyError(error)).toBe("Too many requests right now. Please wait a moment and try again.");

    vi.stubEnv("OPENAI_API_KEY", "");
    fetchMock.mockClear();
    const missing = await classifyText("A valid review").catch((caught: unknown) => caught);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(friendlyError(missing)).toBe("AI analysis is not configured on this deployment. Please contact the site owner.");
  });
});
