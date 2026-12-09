import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const clientId = z.string().uuid();

export const listAnalysesFn = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ clientId }).parse(d))
  .handler(async ({ data }) => {
    const { data: rows, error } = await supabaseAdmin.from("analyses").select("id,kind,input_preview,sentiment,confidence,model,processing_ms,details,created_at").eq("client_id", data.clientId).order("created_at", { ascending: false }).limit(500);
    if (error) { console.error(error); throw new Error("Couldn't load history"); }
    return rows ?? [];
  });

export const deleteAnalysisFn = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ clientId, id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { error } = await supabaseAdmin.from("analyses").delete().eq("id", data.id).eq("client_id", data.clientId);
    if (error) { console.error(error); throw new Error("Couldn't delete"); }
    return { ok: true };
  });
