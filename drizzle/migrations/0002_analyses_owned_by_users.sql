ALTER TABLE public.analyses ADD COLUMN user_id uuid;
CREATE INDEX analyses_user_created ON public.analyses (user_id, created_at DESC);
DROP POLICY "add analyses" ON public.analyses;
REVOKE INSERT ON public.analyses FROM anon;
GRANT SELECT, INSERT, DELETE ON public.analyses TO authenticated;
CREATE POLICY "own analyses select" ON public.analyses FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "own analyses insert" ON public.analyses FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "own analyses delete" ON public.analyses FOR DELETE TO authenticated USING (user_id = (select auth.uid()));