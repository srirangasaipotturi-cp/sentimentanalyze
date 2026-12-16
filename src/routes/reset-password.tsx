import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GlassCard } from "@/components/app/ui";
import { supabase } from "@/integrations/supabase/client";
import { readAuthLink } from "@/lib/auth-links";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Set a new password — SentimentAI" },
      { name: "description", content: "Choose a new password for your SentimentAI account." },
      { property: "og:title", content: "Set a new password — SentimentAI" },
      { property: "og:description", content: "Choose a new password." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPage,
});

function ResetPage() {
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  // The form only opens for someone who arrived through the emailed reset link.
  const [state, setState] = useState<"checking" | "ready" | "invalid">("checking");
  const navigate = useNavigate();

  useEffect(() => {
    // Read the link before the sign-in client consumes it from the address bar.
    const link = readAuthLink(window.location.hash);
    const { data } = supabase.auth.onAuthStateChange((e) => { if (e === "PASSWORD_RECOVERY") setState("ready"); });
    if (link === "recovery") void supabase.auth.getSession().then(({ data: s }) => setState((cur) => (cur === "ready" || s.session ? "ready" : "invalid")));
    else setState((cur) => (cur === "ready" ? cur : "invalid"));
    return () => data.subscription.unsubscribe();
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pw !== confirm) { toast.error("The two passwords don't match."); return; }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) {
      toast.error(/session|expired|invalid/i.test(error.message) ? "This reset link is invalid or expired. Request a new one." : error.message);
      return;
    }
    toast.success("Password updated");
    void navigate({ to: "/dashboard", replace: true });
  }

  return (
    <div className="mx-auto max-w-md">
      <GlassCard className="p-8">
        <h1 className="mb-6 font-display text-2xl font-semibold">Set a new password</h1>
        {state === "checking" && <Loader2 className="size-6 animate-spin" aria-label="Checking your reset link" />}
        {state === "invalid" && (
          <div className="space-y-4">
            <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm">This reset link is invalid or has expired. Reset links work once and only for a short time.</p>
            <Button asChild className="w-full bg-brand"><Link to="/auth">Request a new link</Link></Button>
          </div>
        )}
        {state === "ready" && (
          <form onSubmit={submit} className="space-y-4">
            <div><Label htmlFor="pw">New password</Label><Input id="pw" type="password" required minLength={8} autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} className="mt-1.5 bg-background/40" /></div>
            <div><Label htmlFor="pw2">Confirm new password</Label><Input id="pw2" type="password" required minLength={8} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className="mt-1.5 bg-background/40" /></div>
            <Button type="submit" disabled={busy} className="w-full bg-brand">{busy && <Loader2 className="size-4 animate-spin" />}Update password</Button>
          </form>
        )}
      </GlassCard>
    </div>
  );
}
