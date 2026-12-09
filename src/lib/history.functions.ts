import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

/** Moves analyses made in this browser before signing in onto the signed-in account (only unowned rows). */
export const claimBrowserHistory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ clientId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await supabaseAdmin.from("analyses").update({ user_id: context.userId }).eq("client_id", data.clientId).is("user_id", null);
    if (error) console.error(error);
    return { ok: !error };
  });
