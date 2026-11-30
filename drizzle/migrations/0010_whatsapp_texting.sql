ALTER TABLE public.events ADD COLUMN organiser_whatsapp text CHECK (organiser_whatsapp ~ '^[1-9][0-9]{7,14}$');
ALTER TABLE public.events ADD COLUMN start_time text CHECK (start_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');
CREATE INDEX events_organiser_whatsapp_idx ON public.events(organiser_whatsapp);
CREATE TABLE public.event_changes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_at timestamptz NOT NULL DEFAULT now(),
 event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
 source text NOT NULL DEFAULT 'whatsapp' CHECK (source IN ('whatsapp')),
 kind text NOT NULL CHECK (kind IN ('start_time','date','venue','capacity','note')),
 value text NOT NULL CHECK (char_length(value) BETWEEN 1 AND 500),
 from_phone text NOT NULL CHECK (from_phone ~ '^[1-9][0-9]{7,14}$'),
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','cancelled','expired')),
 decided_at timestamptz
);
GRANT ALL ON public.event_changes TO service_role;
REVOKE ALL ON public.event_changes FROM anon, authenticated;
ALTER TABLE public.event_changes ENABLE ROW LEVEL SECURITY;
CREATE INDEX event_changes_event_id_idx ON public.event_changes(event_id, created_at DESC);
CREATE TABLE public.whatsapp_inbound (
 wa_message_id text PRIMARY KEY CHECK (char_length(wa_message_id) <= 200),
 created_at timestamptz NOT NULL DEFAULT now(),
 from_phone text NOT NULL
);
GRANT ALL ON public.whatsapp_inbound TO service_role;
REVOKE ALL ON public.whatsapp_inbound FROM anon, authenticated;
ALTER TABLE public.whatsapp_inbound ENABLE ROW LEVEL SECURITY;
