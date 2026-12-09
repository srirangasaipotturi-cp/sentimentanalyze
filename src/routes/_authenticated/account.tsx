import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Loader2, Upload, User } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GlassCard, PageHeader } from "@/components/app/ui";
import { getProfile, updateProfile, uploadAvatar } from "@/lib/profile";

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
