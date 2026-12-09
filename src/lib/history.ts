import { supabase } from "@/integrations/supabase/client";
import { deleteAnalysisFn, listAnalysesFn } from "./history.functions";
import type { Json } from "@/integrations/supabase/types";

const KEY = "sentimentai-client-id";
/** Anonymous per-browser id so each visitor sees only their own history (no accounts yet). */
export function getClientId(): string {
  let id = localStorage.getItem(KEY);
  if (!id) { id = crypto.randomUUID(); localStorage.setItem(KEY, id); }
  return id;
}

export interface AnalysisRow { id: string; kind: string; input_preview: string; sentiment: string; confidence: number | null; model: string; processing_ms: number; details: Json; created_at: string }

export async function saveAnalysis(row: { kind: "text" | "video"; input_preview: string; sentiment: string; confidence: number; model: string; processing_ms: number; details: unknown }) {
  const { error } = await supabase.from("analyses").insert({ ...row, details: JSON.parse(JSON.stringify(row.details)) as { [k: string]: Json }, client_id: getClientId() });
  if (error) console.error(error);
}

export async function listAnalyses(): Promise<AnalysisRow[]> {
  return (await listAnalysesFn({ data: { clientId: getClientId() } })) as AnalysisRow[];
}

export async function deleteAnalysis(id: string) {
  await deleteAnalysisFn({ data: { clientId: getClientId(), id } });
}
