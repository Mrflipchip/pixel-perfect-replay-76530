ALTER TABLE public.events ADD COLUMN volunteer_code text NOT NULL DEFAULT encode(extensions.gen_random_bytes(8), 'hex') UNIQUE;
ALTER TABLE public.events ADD COLUMN volunteer_signup_open boolean NOT NULL DEFAULT false;
ALTER TABLE public.events ADD COLUMN volunteer_contact text CHECK (char_length(volunteer_contact) <= 200);
ALTER TABLE public.events ADD COLUMN volunteer_meeting_point text CHECK (char_length(volunteer_meeting_point) <= 200);
CREATE TABLE public.volunteer_roles (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_at timestamptz NOT NULL DEFAULT now(),
 event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
 name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60), brief text NOT NULL DEFAULT '' CHECK (char_length(brief) <= 600),
 sort int NOT NULL DEFAULT 0
);
GRANT ALL ON public.volunteer_roles TO service_role;
REVOKE ALL ON public.volunteer_roles FROM anon, authenticated;
ALTER TABLE public.volunteer_roles ENABLE ROW LEVEL SECURITY;
CREATE INDEX volunteer_roles_event_id_idx ON public.volunteer_roles(event_id);
CREATE TABLE public.volunteer_shifts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_at timestamptz NOT NULL DEFAULT now(),
 event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
 role_id uuid NOT NULL REFERENCES public.volunteer_roles(id) ON DELETE CASCADE,
 starts_at timestamptz NOT NULL, ends_at timestamptz NOT NULL, needed int NOT NULL DEFAULT 1 CHECK (needed BETWEEN 1 AND 50),
 location text CHECK (char_length(location) <= 200), CHECK (ends_at > starts_at)
);
GRANT ALL ON public.volunteer_shifts TO service_role;
REVOKE ALL ON public.volunteer_shifts FROM anon, authenticated;
ALTER TABLE public.volunteer_shifts ENABLE ROW LEVEL SECURITY;
CREATE INDEX volunteer_shifts_event_id_idx ON public.volunteer_shifts(event_id);
CREATE INDEX volunteer_shifts_role_id_idx ON public.volunteer_shifts(role_id);
CREATE TABLE public.volunteers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
 name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100), email text NOT NULL CHECK (char_length(email) <= 254),
 source text NOT NULL CHECK (source IN ('own_crowd','signup','pool')),
 status text NOT NULL CHECK (status IN ('invited','applied','confirmed','declined')),
 preferred_role_id uuid REFERENCES public.volunteer_roles(id) ON DELETE SET NULL,
 shift_id uuid REFERENCES public.volunteer_shifts(id) ON DELETE SET NULL,
 availability text CHECK (char_length(availability) <= 300),
 token text NOT NULL UNIQUE DEFAULT encode(extensions.gen_random_bytes(16), 'hex'),
 pool_opt_in boolean NOT NULL DEFAULT false,
 responded_at timestamptz, checked_in_at timestamptz,
 UNIQUE (event_id, email)
);
GRANT ALL ON public.volunteers TO service_role;
REVOKE ALL ON public.volunteers FROM anon, authenticated;
ALTER TABLE public.volunteers ENABLE ROW LEVEL SECURITY;
CREATE INDEX volunteers_event_id_idx ON public.volunteers(event_id);
CREATE INDEX volunteers_shift_id_idx ON public.volunteers(shift_id);
CREATE INDEX volunteers_preferred_role_id_idx ON public.volunteers(preferred_role_id);
CREATE TRIGGER volunteers_updated_at BEFORE UPDATE ON public.volunteers FOR EACH ROW EXECUTE FUNCTION public.ripple_touch_updated_at();
CREATE TABLE public.volunteer_emails (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_at timestamptz NOT NULL DEFAULT now(),
 event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
 volunteer_id uuid NOT NULL REFERENCES public.volunteers(id) ON DELETE CASCADE,
 kind text NOT NULL CHECK (kind IN ('invite','nudge','accepted','declined','shift')),
 to_address text NOT NULL, subject text NOT NULL, body_text text NOT NULL,
 status text NOT NULL CHECK (status IN ('sending','sent','failed')), provider text CHECK (provider IN ('gmail','outlook')),
 provider_message_id text, error text, sent_at timestamptz,
 UNIQUE (volunteer_id, kind)
);
GRANT ALL ON public.volunteer_emails TO service_role;
REVOKE ALL ON public.volunteer_emails FROM anon, authenticated;
ALTER TABLE public.volunteer_emails ENABLE ROW LEVEL SECURITY;
CREATE INDEX volunteer_emails_event_id_idx ON public.volunteer_emails(event_id);
CREATE TABLE public.volunteer_pool (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), joined_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 email text NOT NULL UNIQUE CHECK (char_length(email) <= 254), name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
 city text CHECK (char_length(city) <= 100), roles text[] NOT NULL DEFAULT '{}', shifts_done int NOT NULL DEFAULT 0 CHECK (shifts_done >= 0),
 opted_in boolean NOT NULL DEFAULT true
);
GRANT ALL ON public.volunteer_pool TO service_role;
REVOKE ALL ON public.volunteer_pool FROM anon, authenticated;
ALTER TABLE public.volunteer_pool ENABLE ROW LEVEL SECURITY;
CREATE INDEX volunteer_pool_city_idx ON public.volunteer_pool(lower(city)) WHERE opted_in;
CREATE TRIGGER volunteer_pool_updated_at BEFORE UPDATE ON public.volunteer_pool FOR EACH ROW EXECUTE FUNCTION public.ripple_touch_updated_at();
CREATE TABLE public.volunteer_clubs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_at timestamptz NOT NULL DEFAULT now(),
 city text NOT NULL, name text NOT NULL, kind text NOT NULL CHECK (kind IN ('student_club','volunteer_group','community','volunteer_site')),
 focus text NOT NULL DEFAULT '', size_band text NOT NULL DEFAULT '', best_time text NOT NULL DEFAULT '', contact_label text NOT NULL DEFAULT '',
 tags text[] NOT NULL DEFAULT '{}', is_sample boolean NOT NULL DEFAULT false
);
GRANT ALL ON public.volunteer_clubs TO service_role;
REVOKE ALL ON public.volunteer_clubs FROM anon, authenticated;
ALTER TABLE public.volunteer_clubs ENABLE ROW LEVEL SECURITY;
CREATE INDEX volunteer_clubs_city_idx ON public.volunteer_clubs(lower(city));
INSERT INTO public.volunteer_clubs(id,city,name,kind,focus,size_band,best_time,contact_label,tags,is_sample) VALUES
 ('70000000-0000-4000-8000-000000000001','New York','Campus Founders Circle','student_club','Student founders and startup fans','80 members','Two weeks ahead, weekday evenings','Club lead','{tech,startups,networking}',true),
 ('70000000-0000-4000-8000-000000000002','New York','Hudson Helping Hands','volunteer_group','Weekend community events','200 volunteers','Ten days ahead','Volunteer coordinator','{community,setup,greeting}',true),
 ('70000000-0000-4000-8000-000000000003','New York','Brooklyn Makers Slack','community','Makers, designers and photographers','1,500 members','Monday mornings','Community manager','{photos,design,creative}',true),
 ('70000000-0000-4000-8000-000000000004','New York','Midtown Events Collective','volunteer_group','Event crews for meetups and talks','60 regulars','Three weeks ahead','Crew organiser','{door,check in,setup}',true),
 ('70000000-0000-4000-8000-000000000005','New York','Graduate Business Society','student_club','MBA students looking for industry contact','150 members','Start of the month','Events officer','{business,networking,greeting}',true),
 ('70000000-0000-4000-8000-000000000006','New York','City Volunteer Board','volunteer_site','Listings site for one off volunteer roles','Large audience','Any time, posts stay up two weeks','Listing form','{general,door,setup}',true),
 ('70000000-0000-4000-8000-000000000007','New York','Diaspora Builders Discord','community','Founders and operators from the diaspora','900 members','Thursday evenings','Moderator','{startups,networking,community}',true);
COMMENT ON TABLE public.volunteers IS 'Private rota. Server functions verify the event organiser key, or the volunteer''s own random token, before reading or changing a row.';
COMMENT ON TABLE public.volunteer_pool IS 'Opt in only. People who leave the pool are never contacted again. Emails are never shown to organisers until the volunteer accepts.';
COMMENT ON TABLE public.volunteer_clubs IS 'Ripple city list. Rows marked is_sample are fictional placeholders until the real list is built.';
COMMENT ON COLUMN public.events.volunteer_code IS 'Public random code for the volunteer sign up page. Grants nothing beyond applying.';
