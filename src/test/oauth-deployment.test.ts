import { describe, expect, it } from "vitest";
import deployment from "../../vercel.json";

describe("Vercel managed OAuth routing", () => {
  it("temporarily redirects only the OAuth entry point to the fixed Lovable host", () => {
    expect(deployment.redirects).toEqual([
      {
        source: "/~oauth/initiate",
        destination: "https://sentimentanalyze.lovable.app/~oauth/initiate",
        permanent: false,
      },
    ]);
    expect(deployment).not.toHaveProperty("rewrites");
    expect(deployment).not.toHaveProperty("env");
  });
});