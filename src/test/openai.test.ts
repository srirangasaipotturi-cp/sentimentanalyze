// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { analyzeFrames, classifyText, friendlyError, transcribe } from "@/lib/sentiment.server";

const fetchMock = vi.fn<typeof fetch>();
const textResult = { sentiment: "positive", positive: 8, negative: 1, neutral: 1, keywords: ["love"], explanation: "The review expresses delight." };
function completion(value: unknown) {
  return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(value) } }] }), { status: 200 });
}

beforeEach(() => {
  vi.stubEnv("OPENAI_API_KEY", "test-only-not-a-real-key");
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("direct OpenAI analysis", () => {
  it("uses gpt-4o-mini directly with a server authorization header and the original result contract", async () => {
    fetchMock.mockResolvedValueOnce(completion(textResult));
    const result = await classifyText("I love this camera");
    expect(fetchMock).toHaveBeenCalledWith("https://api.openai.com/v1/chat/completions", expect.objectContaining({ headers: expect.objectContaining({ Authorization: "Bearer test-only-not-a-real-key" }) }));
    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(body.model).toBe("gpt-4o-mini");
    expect(body.response_format.json_schema.strict).toBe(true);
    expect(body.messages[1].content).toBe("I love this camera");
    expect(result).toMatchObject({ sentiment: "positive", confidence: 0.8, scores: { positive: 0.8, negative: 0.1, neutral: 0.1 }, keywords: ["love"], explanation: textResult.explanation, model: "SentimentAI language model" });
  });

  it("preserves the text length limit", async () => {
    fetchMock.mockResolvedValueOnce(completion(textResult));
    await classifyText("a".repeat(9000));
    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)).messages[1].content).toHaveLength(8000);
  });

  it("sends frame images using OpenAI vision content and preserves emotion results", async () => {
    fetchMock.mockResolvedValueOnce(completion({ frames: [{ face: true, expression: "happy", confidence: 0.9 }, { face: false, expression: "none", confidence: 0 }] }));
    const results = await analyzeFrames([{ dataUrl: "data:image/jpeg;base64,AA==", timeSec: 2 }, { dataUrl: "data:image/jpeg;base64,AA==", timeSec: 4 }]);
    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(body.model).toBe("gpt-4o-mini");
    expect(body.messages[0].content[1]).toEqual({ type: "image_url", image_url: { url: "data:image/jpeg;base64,AA==", detail: "low" } });
    expect(results).toEqual([{ index: 0, timeSec: 2, faceDetected: true, expression: "happy", confidence: 0.9 }, { index: 1, timeSec: 4, faceDetected: false, expression: null, confidence: 0 }]);
  });

  it("skips OpenAI vision for audio-only uploads", async () => {
    expect(await analyzeFrames([])).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends named WAV files to OpenAI transcription and trims the transcript", async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ text: " I love this camera. " })));
    expect(await transcribe(new Blob(["audio"]), "audio.wav")).toBe("I love this camera.");
    expect(fetchMock.mock.calls[0]?.[0]).toBe("https://api.openai.com/v1/audio/transcriptions");
    const body = fetchMock.mock.calls[0]?.[1]?.body as FormData;
    expect(body.get("model")).toBe("gpt-4o-mini-transcribe");
    const file = body.get("file") as File;
    expect(file.name).toBe("audio.wav");
    expect(file.type).toBe("audio/wav");
  });

  it("needs no Lovable key and never falls back when the OpenAI key is missing", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    vi.stubEnv("LOVABLE_API_KEY", "");
    const error = await classifyText("I love this camera").catch((e: unknown) => e);
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(friendlyError(error)).toContain("Set OPENAI_API_KEY on the server");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    [429, "rate_limit_exceeded", "Too many requests"],
    [429, "insufficient_quota", "OpenAI quota is used up"],
    [401, "invalid_api_key", "couldn't complete this analysis"],
    [500, "server_error", "couldn't complete this analysis"],
  ])("handles OpenAI status %s (%s) without exposing secrets", async (status, code, expected) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ error: { code, message: "private provider details" } }), { status }));
    const error = await classifyText("I love this camera").catch((e: unknown) => e);
    expect(friendlyError(error)).toContain(expected);
    expect(friendlyError(error)).not.toContain("private provider details");
  });

  it("rejects invalid model output rather than returning an invalid result", async () => {
    fetchMock.mockResolvedValueOnce(completion({ ...textResult, positive: -1 }));
    await expect(classifyText("I love this camera")).rejects.toThrow();
  });

  it("preserves the visual-only fallback when transcription is refused", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    fetchMock.mockResolvedValueOnce(new Response("{}", { status: 500 }));
    expect(await transcribe(new Blob(["audio"]), "audio.wav")).toBe("");
  });
});