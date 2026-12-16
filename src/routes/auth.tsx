import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GlassCard } from "@/components/app/ui";
import { SocialButtons } from "@/components/app/SocialButtons";
import { supabase } from "@/integrations/supabase/client";
import { readAuthLink } from "@/lib/auth-links";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { redirect?: string } => {
    const r = s["redirect"];
    return typeof r === "string" && r.startsWith("/") && !r.startsWith("//") ? { redirect: r } : {};
  },
  head: () => ({
    meta: [
      { title: "Sign in — SentimentAI" },
      { name: "description", content: "Sign in to keep your sentiment analysis history across devices." },
      { property: "og:title", content: "Sign in — SentimentAI" },
      { property: "og:description", content: "Sign in to SentimentAI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

const RETURN_KEY = "sentimentai-return-to";

function AuthPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup" | "forgot">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  // Set while an account is waiting for its email to be confirmed.
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const switchTo = (m: typeof mode) => { setMode(m); setNotice(null); setPendingEmail(null); };

  useEffect(() => {
    if (search.redirect) sessionStorage.setItem(RETURN_KEY, search.redirect);
    if (readAuthLink(window.location.hash) === "error") setNotice("That email link is invalid or has expired. Sign in, or ask for a new one below.");
    const goBack = () => {
      const to = sessionStorage.getItem(RETURN_KEY) ?? "/dashboard";
      sessionStorage.removeItem(RETURN_KEY);
      void navigate({ to: to.startsWith("/") && !to.startsWith("//") ? to : "/dashboard", replace: true });
    };
    void supabase.auth.getSession().then(({ data }) => { if (data.session) goBack(); });
    const { data } = supabase.auth.onAuthStateChange((e, s) => { if (e === "SIGNED_IN" && s) goBack(); });
    return () => data.subscription.unsubscribe();
  }, [search.redirect, navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setNotice(null); setPendingEmail(null);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          if (error.code !== "email_not_confirmed" && !/not confirmed/i.test(error.message)) throw error;
          setPendingEmail(email);
          setNotice("Your email address isn't confirmed yet. Click the link we emailed you, then sign in.");
        }
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${window.location.origin}/auth` } });
        if (error) throw error;
        if (!data.session) {
          setPendingEmail(email);
          setNotice(`We sent a confirmation link to ${email}. Click it to finish creating your account.`);
        }
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) throw error;
        setNotice("If an account exists for that email, a reset link is on its way.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally { setBusy(false); }
  }

  async function resend() {
    if (!pendingEmail) return;
    setBusy(true);
    const { error } = await supabase.auth.resend({ type: "signup", email: pendingEmail, options: { emailRedirectTo: `${window.location.origin}/auth` } });
    setBusy(false);
    if (error) toast.error(/rate|seconds|wait/i.test(error.message) ? "Please wait a minute before asking for another email." : "Couldn't send the email. Please try again.");
    else toast.success("Confirmation email sent.");
  }

  const title = mode === "signin" ? "Welcome back" : mode === "signup" ? "Create your account" : "Reset your password";
  return (
    <div className="mx-auto max-w-md">
      <GlassCard className="p-8">
        <h1 className="font-display text-2xl font-semibold">{title}</h1>
        <p className="mt-1 mb-6 text-sm text-muted-foreground">Your analysis history is saved to your account and available on every device.</p>
        {mode !== "forgot" && <><SocialButtons /><div className="my-5 flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />or with email<span className="h-px flex-1 bg-border" /></div></>}
        <form onSubmit={submit} className="space-y-4">
          <div><Label htmlFor="email">Email</Label><Input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1.5 bg-background/40" /></div>
          {mode !== "forgot" && <div><Label htmlFor="password">Password</Label><Input id="password" type="password" required minLength={8} autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1.5 bg-background/40" /></div>}
          {notice && <div role="status" className="rounded-lg border border-primary/40 bg-primary/10 p-3 text-sm"><p>{notice}</p>{pendingEmail && <button type="button" disabled={busy} onClick={() => void resend()} className="mt-2 font-medium text-primary hover:underline disabled:opacity-60">Resend confirmation email</button>}</div>}
          <Button type="submit" disabled={busy} className="w-full bg-brand">{busy && <Loader2 className="size-4 animate-spin" />}{mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Send reset link"}</Button>
        </form>
        <div className="mt-5 flex flex-wrap justify-between gap-2 text-sm">
          {mode === "signin" ? <button className="text-primary hover:underline" onClick={() => switchTo("signup")}>Create an account</button> : <button className="text-primary hover:underline" onClick={() => switchTo("signin")}>Back to sign in</button>}
          {mode === "signin" && <button className="text-muted-foreground hover:underline" onClick={() => switchTo("forgot")}>Forgot password?</button>}
        </div>
      </GlassCard>
    </div>
  );
}
