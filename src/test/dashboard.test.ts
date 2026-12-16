import { describe, expect, it } from "vitest";
import { summarize, timeAgo } from "@/lib/dashboard";

describe("summarize", () => {
  it("counts analyses by type and result, with shares of the total", () => {
    const s = summarize([
      { kind: "text", sentiment: "positive" },
      { kind: "text", sentiment: "positive" },
      { kind: "video", sentiment: "negative" },
      { kind: "video", sentiment: "undetermined" },
    ]);
    expect(s).toMatchObject({ total: 4, text: 2, video: 2, positive: 2, negative: 1, neutral: 0 });
    expect(s.share).toEqual({ positive: 50, negative: 25, neutral: 0 });
  });
  it("shows zeros, not NaN, when there is nothing yet", () => {
    expect(summarize([]).share).toEqual({ positive: 0, negative: 0, neutral: 0 });
  });
});

describe("timeAgo", () => {
  it("describes how long ago an analysis ran", () => {
    const now = Date.parse("2026-12-16T12:00:00Z");
    expect(timeAgo("2026-12-16T11:59:40Z", now)).toBe("just now");
    expect(timeAgo("2026-12-16T11:15:00Z", now)).toBe("45 min ago");
    expect(timeAgo("2026-12-16T09:00:00Z", now)).toBe("3 h ago");
    expect(timeAgo("2026-12-14T12:00:00Z", now)).toBe("2 d ago");
  });
});
