import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthForm } from "@/components/app/AuthForm";

const { navigate, getSession, signUp, resend } = vi.hoisted(() => ({ navigate: vi.fn(), getSession: vi.fn(), signUp: vi.fn(), resend: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => navigate,
  Link: ({ children, to }: { children: React.ReactNode; to: string }) => <a href={to}>{children}</a>,
}));
vi.mock("@/components/app/SocialButtons", () => ({ SocialButtons: () => null }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: {
  getSession, signUp, resend,
  onAuthStateChange: () => ({ data: { subscription: { unsubscribe: vi.fn() } } }),
} } }));

describe("Email confirmation flow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.replaceState({}, "", "/auth");
    sessionStorage.clear();
    getSession.mockResolvedValue({ data: { session: null }, error: null });
    signUp.mockResolvedValue({ data: { session: null }, error: null });
    resend.mockResolvedValue({ error: null });
  });
  afterEach(cleanup);

  it("keeps a new account signed out until confirmation and uses the current-origin callback", async () => {
    render(<AuthForm initialMode="signup" redirect={undefined} />);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "test@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "test-password-123" } });
    fireEvent.submit(screen.getByRole("button", { name: "Create account" }).closest("form")!);
    await waitFor(() => expect(signUp).toHaveBeenCalledWith({ email: "test@example.com", password: "test-password-123", options: { emailRedirectTo: `${window.location.origin}/auth` } }));
    await screen.findByText("We sent a confirmation link to test@example.com. Click it to finish creating your account.");
    expect(navigate).not.toHaveBeenCalled();
  });

  it("lets an expired-link visitor request a new email without a password", async () => {
    window.history.replaceState({}, "", "/auth#error_code=otp_expired");
    render(<AuthForm initialMode="signin" redirect={undefined} />);
    await screen.findByText(/That email link is invalid or has expired/);
    fireEvent.click(screen.getByRole("button", { name: "Request a new confirmation email" }));
    expect(screen.queryByLabelText("Password")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "test@example.com" } });
    fireEvent.submit(screen.getByRole("button", { name: "Send confirmation link" }).closest("form")!);
    await waitFor(() => expect(resend).toHaveBeenCalledWith({ type: "signup", email: "test@example.com", options: { emailRedirectTo: `${window.location.origin}/auth` } }));
    await screen.findByText(/If this address has an account awaiting confirmation/);
  });

  it("continues to the dashboard only after the existing client supplies a session", async () => {
    getSession.mockResolvedValue({ data: { session: { user: { id: "test-user" } } }, error: null });
    render(<AuthForm initialMode="signin" redirect={undefined} />);
    await waitFor(() => expect(navigate).toHaveBeenCalledWith({ to: "/dashboard", replace: true }));
    expect(resend).not.toHaveBeenCalled();
    expect(signUp).not.toHaveBeenCalled();
  });
});