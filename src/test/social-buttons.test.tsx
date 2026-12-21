import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SocialButtons } from "@/components/app/SocialButtons";

const { signInWithOAuth } = vi.hoisted(() => ({ signInWithOAuth: vi.fn() }));
vi.mock("@/integrations/lovable/index", () => ({ lovable: { auth: { signInWithOAuth } } }));

describe("Social sign-in", () => {
  beforeEach(() => { signInWithOAuth.mockReset(); signInWithOAuth.mockResolvedValue({ redirected: true }); });

  it.each(["Microsoft", "Google", "Lovable"])("starts %s sign-in with the public same-origin callback", async (provider) => {
    render(<SocialButtons />);
    fireEvent.click(screen.getByRole("button", { name: `Continue with ${provider}` }));
    await waitFor(() => expect(signInWithOAuth).toHaveBeenCalledWith(provider.toLowerCase(), { redirect_uri: `${window.location.origin}/auth` }));
  });
});