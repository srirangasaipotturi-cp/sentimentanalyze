import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GlassCard } from "@/components/app/ui";
import { supabase } from "@/integrations/supabase/client";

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
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) { toast.error("This reset link is invalid or expired. Request a new one."); return; }
    toast.success("Password updated");
    void navigate({ to: "/history", replace: true });
  }
  return (
    <div className="mx-auto max-w-md">
      <GlassCard className="p-8">
        <h1 className="mb-6 font-display text-2xl font-semibold">Set a new password</h1>
        <form onSubmit={submit} className="space-y-4">
          <div><Label htmlFor="pw">New password</Label><Input id="pw" type="password" required minLength={8} autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} className="mt-1.5 bg-background/40" /></div>
          <Button type="submit" disabled={busy} className="w-full bg-brand">Update password</Button>
        </form>
      </GlassCard>
    </div>
  );
}
