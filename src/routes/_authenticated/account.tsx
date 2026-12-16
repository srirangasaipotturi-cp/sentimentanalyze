import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { BadgeCheck, Loader2, MailWarning, Upload, User } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GlassCard, PageHeader } from "@/components/app/ui";
import { getProfile, updateProfile, uploadAvatar } from "@/lib/profile";
import { isEmailConfirmed } from "@/lib/auth-links";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({
    meta: [
      { title: "Your account — SentimentAI" },
      { name: "description", content: "Edit your display name and avatar." },
      { property: "og:title", content: "Your account — SentimentAI" },
      { property: "og:description", content: "Edit your SentimentAI profile." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AccountPage,
});

function AccountPage() {
  const qc = useQueryClient();
  const { data: profile, isLoading } = useQuery({ queryKey: ["profile"], queryFn: getProfile });
  const [name, setName] = useState("");
  // Asked fresh from the sign-in service, so the status is never a stale local copy.
  const { data: user } = useQuery({ queryKey: ["auth-user"], queryFn: async () => (await supabase.auth.getUser()).data.user });
  const confirmed = isEmailConfirmed(user);
  const resend = useMutation({
    mutationFn: async () => {
      if (!user?.email) return;
      const { error } = await supabase.auth.resend({ type: "signup", email: user.email, options: { emailRedirectTo: `${window.location.origin}/auth` } });
      if (error) throw error;
    },
    onSuccess: () => toast.success("Confirmation email sent."),
    onError: () => toast.error("Couldn't send the email. Please wait a minute and try again."),
  });
  useEffect(() => { if (profile) setName(profile.display_name ?? ""); }, [profile]);
  const saveName = useMutation({
    mutationFn: async () => { if (profile) await updateProfile(profile.id, { display_name: name.trim().slice(0, 80) }); },
    onSuccess: () => { toast.success("Profile saved"); void qc.invalidateQueries({ queryKey: ["profile"] }); },
    onError: () => toast.error("Couldn't save your profile."),
  });
  const upload = useMutation({
    mutationFn: async (f: File) => {
      if (!profile) return;
      if (!f.type.startsWith("image/")) throw new Error("Please choose an image file.");
      if (f.size > 2 * 1024 * 1024) throw new Error("Images must be 2 MB or smaller.");
      await updateProfile(profile.id, { avatar_url: await uploadAvatar(profile.id, f) });
    },
    onSuccess: () => { toast.success("Avatar updated"); void qc.invalidateQueries({ queryKey: ["profile"] }); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Upload failed"),
  });

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Your account" subtitle="How you appear in SentimentAI." />
      <GlassCard className="space-y-6 p-8">
        {isLoading ? <Loader2 className="size-6 animate-spin" /> : (
          <>
            <div className="flex items-center gap-5">
              {profile?.avatarSrc ? <img src={profile.avatarSrc} alt="Your avatar" className="size-20 rounded-full object-cover" /> : <span className="grid size-20 place-items-center rounded-full bg-secondary"><User className="size-8 text-muted-foreground" aria-hidden="true" /></span>}
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-input px-3 py-2 text-sm hover:bg-secondary">
                {upload.isPending ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />} Change avatar
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) upload.mutate(f); }} />
              </label>
            </div>
            {user?.email && (
              <div>
                <p className="text-sm font-medium">Email</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-2">
                  <span className="min-w-0 break-all text-sm text-muted-foreground">{user.email}</span>
                  {confirmed
                    ? <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-primary/40 bg-primary/10 px-2.5 py-0.5 text-xs font-medium"><BadgeCheck className="size-3.5" aria-hidden="true" />Email confirmed</span>
                    : <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-destructive/40 bg-destructive/10 px-2.5 py-0.5 text-xs font-medium"><MailWarning className="size-3.5" aria-hidden="true" />Email not confirmed</span>}
                </div>
                {!confirmed && <button type="button" disabled={resend.isPending} onClick={() => resend.mutate()} className="mt-2 text-sm font-medium text-primary hover:underline disabled:opacity-60">Resend confirmation email</button>}
              </div>
            )}
            <form onSubmit={(e) => { e.preventDefault(); saveName.mutate(); }} className="space-y-3">
              <Label htmlFor="name">Display name</Label>
              <Input id="name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} className="bg-background/40" />
              <Button type="submit" disabled={saveName.isPending} className="bg-brand">Save</Button>
            </form>
          </>
        )}
      </GlassCard>
    </div>
  );
}
