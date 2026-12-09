CREATE TABLE public.analyses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id text NOT NULL,
  kind text NOT NULL,
  input_preview text NOT NULL DEFAULT '',
  sentiment text NOT NULL,
  confidence real,
  model text NOT NULL DEFAULT '',
  processing_ms integer NOT NULL DEFAULT 0,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, DELETE ON public.analyses TO anon, authenticated;
GRANT ALL ON public.analyses TO service_role;
ALTER TABLE public.analyses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read analyses" ON public.analyses FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "add analyses" ON public.analyses FOR INSERT TO anon, authenticated WITH CHECK (length(client_id) between 8 and 64);
CREATE POLICY "delete analyses" ON public.analyses FOR DELETE TO anon, authenticated USING (true);
CREATE INDEX analyses_client_created ON public.analyses (client_id, created_at DESC);