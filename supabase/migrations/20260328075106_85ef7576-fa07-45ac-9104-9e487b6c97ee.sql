
-- Fix overly permissive INSERT policies for concepts and questions
-- These tables are only inserted by edge functions via service role, so we restrict client-side inserts
DROP POLICY "Service role can insert concepts" ON public.concepts;
DROP POLICY "Service role can insert questions" ON public.questions;

-- Only allow inserts via service role (no client-side inserts)
CREATE POLICY "No direct client inserts on concepts" ON public.concepts FOR INSERT WITH CHECK (false);
CREATE POLICY "No direct client inserts on questions" ON public.questions FOR INSERT WITH CHECK (false);
