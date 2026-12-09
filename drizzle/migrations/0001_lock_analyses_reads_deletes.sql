DROP POLICY "read analyses" ON public.analyses;
DROP POLICY "delete analyses" ON public.analyses;
REVOKE SELECT, DELETE ON public.analyses FROM anon, authenticated;