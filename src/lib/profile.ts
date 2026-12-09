import { supabase } from "@/integrations/supabase/client";

export interface Profile { id: string; display_name: string | null; avatar_url: string | null }
const STORAGE_PREFIX = "storage:";

export async function getProfile(): Promise<(Profile & { avatarSrc: string | null }) | null> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return null;
  const { data, error } = await supabase.from("profiles").select("id,display_name,avatar_url").eq("id", session.user.id).maybeSingle();
  if (error) throw error;
  const p: Profile = data ?? { id: session.user.id, display_name: null, avatar_url: null };
  let avatarSrc: string | null = null;
  if (p.avatar_url?.startsWith(STORAGE_PREFIX)) {
    const { data: s } = await supabase.storage.from("avatars").createSignedUrl(p.avatar_url.slice(STORAGE_PREFIX.length), 3600);
    avatarSrc = s?.signedUrl ?? null;
  } else if (p.avatar_url?.startsWith("https://")) avatarSrc = p.avatar_url;
  return { ...p, avatarSrc };
}

export async function updateProfile(userId: string, patch: { display_name?: string; avatar_url?: string }) {
  const { error } = await supabase.from("profiles").upsert({ id: userId, ...patch, updated_at: new Date().toISOString() });
  if (error) throw error;
}

export async function uploadAvatar(userId: string, file: File): Promise<string> {
  const ext = (file.name.split(".").pop() ?? "png").toLowerCase().replace(/[^a-z0-9]/g, "");
  const path = `${userId}/avatar-${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from("avatars").upload(path, file, { upsert: true, contentType: file.type });
  if (error) throw error;
  return STORAGE_PREFIX + path;
}
