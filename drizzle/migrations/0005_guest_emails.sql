ALTER TABLE public.events ADD COLUMN organiser_key text NOT NULL DEFAULT encode(gen_random_bytes(16), 'hex') UNIQUE;
CREATE TABLE public.mail_connections (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), event_id uuid NOT NULL UNIQUE REFERENCES public.events(id) ON DELETE CASCADE,
 provider text NOT NULL CHECK(provider IN ('gmail','outlook')), from_address text NOT NULL, from_name text NOT NULL DEFAULT '',
 refresh_token_encrypted text NOT NULL, access_token_encrypted text NOT NULL, access_expires_at timestamptz NOT NULL,
 scopes text[] NOT NULL DEFAULT '{}', connected_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.mail_connections TO service_role;
REVOKE ALL ON public.mail_connections FROM anon, authenticated;
ALTER TABLE public.mail_connections ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.email_outbox (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
 guest_id uuid NOT NULL REFERENCES public.guests(id) ON DELETE CASCADE, kind text NOT NULL CHECK(kind IN ('invite','reminder','last_call','pass')),
 to_address text NOT NULL, subject text NOT NULL, body_text text NOT NULL, body_html text NOT NULL, dry_run boolean NOT NULL DEFAULT true,
 status text NOT NULL CHECK(status IN ('preview','sent','failed','skipped')), skip_reason text, provider text CHECK(provider IN ('gmail','outlook')),
 provider_message_id text, error text, scheduled_for timestamptz, sent_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(),
 CHECK(status <> 'sent' OR (dry_run = false AND sent_at IS NOT NULL))
);
GRANT ALL ON public.email_outbox TO service_role;
REVOKE ALL ON public.email_outbox FROM anon, authenticated;
ALTER TABLE public.email_outbox ENABLE ROW LEVEL SECURITY;
CREATE INDEX email_outbox_event_id_idx ON public.email_outbox(event_id);
CREATE INDEX email_outbox_guest_id_idx ON public.email_outbox(guest_id);
CREATE UNIQUE INDEX email_outbox_one_real_kind ON public.email_outbox(guest_id,kind) WHERE dry_run=false;
CREATE TABLE public.mail_oauth_states (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), state text NOT NULL UNIQUE, event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
 provider text NOT NULL CHECK(provider IN ('gmail','outlook')), pkce_verifier text NOT NULL,
 expires_at timestamptz NOT NULL DEFAULT (now() + interval '10 minutes'), created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.mail_oauth_states TO service_role;
REVOKE ALL ON public.mail_oauth_states FROM anon, authenticated;
ALTER TABLE public.mail_oauth_states ENABLE ROW LEVEL SECURITY;
CREATE INDEX mail_oauth_states_event_id_idx ON public.mail_oauth_states(event_id);
CREATE INDEX mail_oauth_states_expires_at_idx ON public.mail_oauth_states(expires_at);
COMMENT ON TABLE public.mail_connections IS 'Server only. Tokens use AES-GCM encryption with MAIL_TOKEN_KEY. Connection unavailable when key is not configured.';
COMMENT ON TABLE public.mail_oauth_states IS 'Server only. Ten minute state consumed atomically and bound to an HttpOnly browser cookie.';
COMMENT ON COLUMN public.events.organiser_key IS 'Private random capability authorising email operations for this event only. Never returned by public lists.';