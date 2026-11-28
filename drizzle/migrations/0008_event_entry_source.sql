ALTER TABLE public.events ADD COLUMN source text NOT NULL DEFAULT 'manual';
ALTER TABLE public.events ADD CONSTRAINT events_source_check CHECK (source IN ('manual', 'luma', 'eventbrite'));
UPDATE public.events SET source = 'luma' WHERE luma_url IS NOT NULL OR luma_event_id IS NOT NULL;
UPDATE public.events SET source = 'eventbrite' WHERE eventbrite_event_id IS NOT NULL OR EXISTS (SELECT 1 FROM public.guests WHERE guests.event_id = events.id AND guests.source = 'eventbrite');