import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

const KEY = "sentimentai-client-id";
/** Per-browser id, kept so analyses made before sign-in can be claimed by the account once. */
export function getClientId(): string {
  let id = localStorage.getItem(KEY);
  if (!id) { id = crypto.randomUUID(); localStorage.setItem(KEY, id); }
  return id;
}

export interface AnalysisRow { id: string; kind: string; input_preview: string; sentiment: string; confidence: number | null; model: string; processing_ms: number; details: Json; created_at: string }

/** Saves to the signed-in account. Returns false when nobody is signed in. */
export async function saveAnalysis(row: { kind: "text" | "video"; input_preview: string; sentiment: string; confidence: number; model: string; processing_ms: number; details: unknown }): Promise<boolean> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return false;
  const { error } = await supabase.from("analyses").insert({ ...row, details: JSON.parse(JSON.stringify(row.details)) as { [k: string]: Json }, client_id: getClientId(), user_id: session.user.id });
  if (error) { console.error(error); return false; }
  return true;
}

export async function listAnalyses(): Promise<AnalysisRow[]> {
  const { data, error } = await supabase.from("analyses").select("id,kind,input_preview,sentiment,confidence,model,processing_ms,details,created_at").order("created_at", { ascending: false }).limit(500);
  if (error) throw error;
  return data ?? [];
}

export async function deleteAnalysis(id: string) {
  const { error } = await supabase.from("analyses").delete().eq("id", id);
  if (error) throw error;
}
