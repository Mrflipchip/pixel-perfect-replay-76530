ALTER TABLE public.guests ADD COLUMN eventbrite_attendee_id text;
ALTER TABLE public.guests ADD COLUMN eventbrite_answers jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.events ADD COLUMN eventbrite_event_id text;
ALTER TABLE public.guests DROP CONSTRAINT guests_source_check;
ALTER TABLE public.guests ADD CONSTRAINT guests_source_check CHECK(source IN ('manual','luma','eventbrite'));
CREATE UNIQUE INDEX events_eventbrite_event_id_unique ON public.events(eventbrite_event_id) WHERE eventbrite_event_id IS NOT NULL;
COMMENT ON COLUMN public.guests.eventbrite_answers IS 'Original Eventbrite registration answer headers, excluding payment and system columns.';