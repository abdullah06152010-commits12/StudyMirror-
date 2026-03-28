CREATE TABLE public.agent_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  document_id uuid REFERENCES public.documents(id) ON DELETE CASCADE,
  agent_name text NOT NULL,
  agent_role text NOT NULL,
  action text NOT NULL,
  input_summary text,
  output_summary text,
  metadata jsonb DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.agent_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own agent logs"
  ON public.agent_logs FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "No direct client inserts on agent_logs"
  ON public.agent_logs FOR INSERT
  TO public
  WITH CHECK (false);

CREATE TABLE public.study_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  document_id uuid REFERENCES public.documents(id) ON DELETE CASCADE,
  plan jsonb NOT NULL DEFAULT '{}',
  difficulty_level text NOT NULL DEFAULT 'medium',
  focus_areas jsonb DEFAULT '[]',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.study_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own study plans"
  ON public.study_plans FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own study plans"
  ON public.study_plans FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own study plans"
  ON public.study_plans FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);

ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS difficulty_level text DEFAULT 'medium';

ALTER PUBLICATION supabase_realtime ADD TABLE public.agent_logs;