ALTER TABLE public.guests
  ADD COLUMN source text NOT NULL DEFAULT 'manual',
  ADD COLUMN approval_status text,
  ADD COLUMN registered_at timestamptz,
  ADD COLUMN linkedin_url text,
  ADD COLUMN luma_answers jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.guests ADD CONSTRAINT guests_source_check CHECK (source IN ('manual','luma'));
ALTER TABLE public.events ADD COLUMN luma_event_id text;
CREATE UNIQUE INDEX events_luma_event_id_key ON public.events(luma_event_id) WHERE luma_event_id IS NOT NULL;