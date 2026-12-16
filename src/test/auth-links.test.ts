import { describe, expect, it } from "vitest";
import { isEmailConfirmed, readAuthLink } from "@/lib/auth-links";

describe("readAuthLink", () => {
  it("accepts a password reset link", () => {
    expect(readAuthLink("#access_token=abc&refresh_token=def&type=recovery")).toBe("recovery");
  });
  it("rejects an expired or invalid link", () => {
    expect(readAuthLink("#error=access_denied&error_code=otp_expired&type=recovery")).toBe("error");
  });
  it("does not treat a plain visit or a sign-up link as a reset link", () => {
    expect(readAuthLink("")).toBe("none");
    expect(readAuthLink("#access_token=abc&type=signup")).toBe("none");
  });
});

describe("isEmailConfirmed", () => {
  it("is true only once the email has a confirmation time", () => {
    expect(isEmailConfirmed({ email_confirmed_at: "2026-12-16T04:00:00Z" })).toBe(true);
    expect(isEmailConfirmed({})).toBe(false);
    expect(isEmailConfirmed(null)).toBe(false);
  });
});
