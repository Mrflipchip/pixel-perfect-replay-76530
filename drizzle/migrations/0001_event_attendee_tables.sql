CREATE TABLE public.events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  organiser_id uuid,
  onboarding_session_id uuid REFERENCES public.onboarding_sessions(id) ON DELETE SET NULL,
  name text NOT NULL,
  event_date timestamptz,
  city text,
  venue text,
  capacity integer,
  luma_url text,
  guest_form_closes_at timestamptz,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'live', 'done'))
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.events TO authenticated;
GRANT ALL ON public.events TO service_role;
REVOKE ALL ON public.events FROM PUBLIC, anon;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
CREATE POLICY events_owner_select ON public.events FOR SELECT TO authenticated USING (organiser_id = (SELECT auth.uid()));
CREATE POLICY events_owner_insert ON public.events FOR INSERT TO authenticated WITH CHECK (organiser_id = (SELECT auth.uid()));
CREATE POLICY events_owner_update ON public.events FOR UPDATE TO authenticated USING (organiser_id = (SELECT auth.uid())) WITH CHECK (organiser_id = (SELECT auth.uid()));
CREATE POLICY events_owner_delete ON public.events FOR DELETE TO authenticated USING (organiser_id = (SELECT auth.uid()));
COMMENT ON COLUMN public.events.organiser_id IS 'Owner auth user UUID; deliberately no auth.users foreign key, per Cloud application-table rules.';
CREATE INDEX events_organiser_id_idx ON public.events(organiser_id);
CREATE INDEX events_onboarding_session_id_idx ON public.events(onboarding_session_id);

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  name text,
  role text,
  company text,
  linkedin_url text,
  goal text CHECK (goal IN ('hiring', 'raising', 'co_founder', 'selling', 'learning')),
  offers text,
  wants text,
  field text,
  time_slots text[] NOT NULL DEFAULT '{}'::text[],
  field_sources jsonb NOT NULL DEFAULT '{}'::jsonb,
  CONSTRAINT profiles_email_lowercase CHECK (email = lower(email)),
  CONSTRAINT profiles_field_sources_valid CHECK (
    jsonb_typeof(field_sources) = 'object'
    AND NOT jsonb_path_exists(field_sources, '$.* ? (@ != "guest" && @ != "treg" && @ != "web")')
  )
);
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
REVOKE ALL ON public.profiles FROM PUBLIC, anon;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY profiles_own_select ON public.profiles FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()) OR lower(email) = lower((SELECT auth.jwt()) ->> 'email'));
CREATE POLICY profiles_own_update ON public.profiles FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid()) OR lower(email) = lower((SELECT auth.jwt()) ->> 'email')) WITH CHECK (user_id = (SELECT auth.uid()) OR lower(email) = lower((SELECT auth.jwt()) ->> 'email'));
COMMENT ON COLUMN public.profiles.user_id IS 'Optional account link; ON DELETE CASCADE follows the Cloud exception for profiles referencing auth.users.';
CREATE INDEX profiles_user_id_idx ON public.profiles(user_id);

CREATE TABLE public.guests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  profile_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  name text NOT NULL,
  email text NOT NULL,
  phone text,
  invite_code text NOT NULL UNIQUE,
  form_filled boolean NOT NULL DEFAULT false,
  flagged boolean NOT NULL DEFAULT false,
  flag_reason text,
  checked_in boolean NOT NULL DEFAULT false,
  checked_in_at timestamptz,
  UNIQUE (event_id, email),
  UNIQUE (event_id, id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.guests TO authenticated;
GRANT ALL ON public.guests TO service_role;
REVOKE ALL ON public.guests FROM PUBLIC, anon;
ALTER TABLE public.guests ENABLE ROW LEVEL SECURITY;
CREATE POLICY guests_own_select ON public.guests FOR SELECT TO authenticated USING (lower(email) = lower((SELECT auth.jwt()) ->> 'email'));
CREATE INDEX guests_event_id_idx ON public.guests(event_id);
CREATE INDEX guests_profile_id_idx ON public.guests(profile_id);

CREATE TABLE public.matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  guest_id uuid NOT NULL REFERENCES public.guests(id) ON DELETE CASCADE,
  matched_guest_id uuid NOT NULL REFERENCES public.guests(id) ON DELETE CASCADE,
  reason text,
  opener text,
  organiser_approved boolean NOT NULL DEFAULT false,
  guest_said_yes boolean NOT NULL DEFAULT false,
  matched_said_yes boolean NOT NULL DEFAULT false,
  both_said_yes boolean GENERATED ALWAYS AS (guest_said_yes AND matched_said_yes) STORED,
  meeting_time timestamptz,
  meeting_spot text,
  UNIQUE (event_id, guest_id, matched_guest_id),
  CONSTRAINT matches_different_guests CHECK (guest_id <> matched_guest_id),
  CONSTRAINT matches_guest_in_event FOREIGN KEY (event_id, guest_id) REFERENCES public.guests(event_id, id) ON DELETE CASCADE,
  CONSTRAINT matches_matched_guest_in_event FOREIGN KEY (event_id, matched_guest_id) REFERENCES public.guests(event_id, id) ON DELETE CASCADE
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.matches TO authenticated;
GRANT ALL ON public.matches TO service_role;
REVOKE ALL ON public.matches FROM PUBLIC, anon;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
CREATE INDEX matches_event_id_idx ON public.matches(event_id);
CREATE INDEX matches_guest_id_idx ON public.matches(guest_id);
CREATE INDEX matches_matched_guest_id_idx ON public.matches(matched_guest_id);
CREATE INDEX matches_event_guest_idx ON public.matches(event_id, guest_id);
CREATE INDEX matches_event_matched_guest_idx ON public.matches(event_id, matched_guest_id);

-- Narrow security-definer predicates avoid guests/profiles/matches policy recursion.
-- They always derive the caller from the authenticated request, never a supplied user ID.
CREATE FUNCTION public.ripple_owns_event(_event_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.events e WHERE e.id = _event_id AND e.organiser_id = (SELECT auth.uid()));
$$;
CREATE FUNCTION public.ripple_owns_guest(_guest_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.guests g WHERE g.id = _guest_id AND lower(g.email) = lower((SELECT auth.jwt()) ->> 'email'));
$$;
CREATE FUNCTION public.ripple_can_view_profile(_profile_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.guests g JOIN public.events e ON e.id = g.event_id
    WHERE g.profile_id = _profile_id AND e.organiser_id = (SELECT auth.uid())
  );
$$;
REVOKE ALL ON FUNCTION public.ripple_owns_event(uuid), public.ripple_owns_guest(uuid), public.ripple_can_view_profile(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ripple_owns_event(uuid), public.ripple_owns_guest(uuid), public.ripple_can_view_profile(uuid) TO authenticated, service_role;

CREATE POLICY guests_organiser_all ON public.guests FOR ALL TO authenticated USING (public.ripple_owns_event(event_id)) WITH CHECK (public.ripple_owns_event(event_id));
CREATE POLICY profiles_organiser_select ON public.profiles FOR SELECT TO authenticated USING (public.ripple_can_view_profile(id));
CREATE POLICY matches_organiser_all ON public.matches FOR ALL TO authenticated USING (public.ripple_owns_event(event_id)) WITH CHECK (public.ripple_owns_event(event_id));
CREATE POLICY matches_guest_select ON public.matches FOR SELECT TO authenticated USING (public.ripple_owns_guest(guest_id) OR public.ripple_owns_guest(matched_guest_id));
CREATE POLICY matches_guest_update ON public.matches FOR UPDATE TO authenticated USING (public.ripple_owns_guest(guest_id) OR public.ripple_owns_guest(matched_guest_id)) WITH CHECK (public.ripple_owns_guest(guest_id) OR public.ripple_owns_guest(matched_guest_id));

-- RLS restricts rows, not changed columns. This trigger enforces each guest's own reply.
CREATE FUNCTION public.ripple_guard_match_reply() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF current_user = 'authenticated' AND NOT public.ripple_owns_event(OLD.event_id) THEN
    IF public.ripple_owns_guest(OLD.guest_id) THEN
      IF (to_jsonb(NEW) - 'guest_said_yes' - 'both_said_yes' - 'updated_at') IS DISTINCT FROM
         (to_jsonb(OLD) - 'guest_said_yes' - 'both_said_yes' - 'updated_at') THEN
        RAISE EXCEPTION 'A guest may update only their own yes flag' USING ERRCODE = '42501';
      END IF;
    ELSIF public.ripple_owns_guest(OLD.matched_guest_id) THEN
      IF (to_jsonb(NEW) - 'matched_said_yes' - 'both_said_yes' - 'updated_at') IS DISTINCT FROM
         (to_jsonb(OLD) - 'matched_said_yes' - 'both_said_yes' - 'updated_at') THEN
        RAISE EXCEPTION 'A guest may update only their own yes flag' USING ERRCODE = '42501';
      END IF;
    ELSE
      RAISE EXCEPTION 'This match does not belong to the guest' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.ripple_guard_match_reply() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER matches_guard_reply BEFORE UPDATE ON public.matches FOR EACH ROW EXECUTE FUNCTION public.ripple_guard_match_reply();

CREATE FUNCTION public.ripple_prepare_profile() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  NEW.email := lower(NEW.email);
  IF TG_OP = 'UPDATE' AND current_user = 'authenticated' THEN
    IF NEW.id IS DISTINCT FROM OLD.id OR NEW.email IS DISTINCT FROM OLD.email OR NEW.user_id IS DISTINCT FROM OLD.user_id OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'Profile identity cannot be reassigned' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.ripple_prepare_profile() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER profiles_prepare BEFORE INSERT OR UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.ripple_prepare_profile();

CREATE FUNCTION public.ripple_touch_updated_at() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.ripple_touch_updated_at() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER events_updated_at BEFORE UPDATE ON public.events FOR EACH ROW EXECUTE FUNCTION public.ripple_touch_updated_at();
CREATE TRIGGER profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.ripple_touch_updated_at();
CREATE TRIGGER guests_updated_at BEFORE UPDATE ON public.guests FOR EACH ROW EXECUTE FUNCTION public.ripple_touch_updated_at();
CREATE TRIGGER matches_updated_at BEFORE UPDATE ON public.matches FOR EACH ROW EXECUTE FUNCTION public.ripple_touch_updated_at();

INSERT INTO public.events (id, name, city, venue, capacity, event_date, guest_form_closes_at, status, organiser_id)
VALUES ('48291300-0000-4000-8000-000000000001', 'Ripple Test Night NYC', 'New York', 'Test venue, Lower Manhattan', 40,
        TIMESTAMP '2026-12-10 18:30:00' AT TIME ZONE 'America/New_York',
        TIMESTAMP '2026-12-07 18:30:00' AT TIME ZONE 'America/New_York', 'live', NULL);

INSERT INTO public.profiles (id, email, name, role, company, linkedin_url, goal, offers, wants, field, time_slots, field_sources)
VALUES
('48291300-0000-4000-8000-000000000101', 'maya.chen@example.com', 'Maya Chen', 'Seed stage founder', 'Harbour Metrics', 'https://www.linkedin.com/in/ripple-test-maya-chen', 'raising', 'Analytics expertise and founder introductions', 'Seed investors and fundraising advice', 'Data analytics', ARRAY['18:30','19:00','19:30'], '{"email":"guest","name":"guest","role":"guest","company":"guest","linkedin_url":"guest","goal":"guest","offers":"guest","wants":"guest","field":"guest","time_slots":"guest"}'),
('48291300-0000-4000-8000-000000000102', 'jordan.brooks@example.com', 'Jordan Brooks', 'VC associate', 'Hudson Seed Partners', 'https://www.linkedin.com/in/ripple-test-jordan-brooks', 'learning', 'Seed investment insights and investor introductions', 'Early stage founders with promising products', 'Venture capital', ARRAY['18:30','19:00'], '{"email":"guest","name":"guest","role":"guest","company":"guest","linkedin_url":"guest","goal":"guest","offers":"guest","wants":"guest","field":"guest","time_slots":"guest"}'),
('48291300-0000-4000-8000-000000000103', 'priya.patel@example.com', 'Priya Patel', 'Startup recruiter', 'Brooklyn Talent', 'https://www.linkedin.com/in/ripple-test-priya-patel', 'hiring', 'Engineering roles and hiring advice', 'Backend engineers and technical leaders', 'Recruitment', ARRAY['19:00','19:30','20:15'], '{"email":"guest","name":"guest","role":"guest","company":"guest","linkedin_url":"guest","goal":"guest","offers":"guest","wants":"guest","field":"guest","time_slots":"guest"}'),
('48291300-0000-4000-8000-000000000104', 'alex.rivera@example.com', 'Alex Rivera', 'Software engineer', 'East River Labs', 'https://www.linkedin.com/in/ripple-test-alex-rivera', 'co_founder', 'Full stack development and rapid prototyping', 'A commercial co founder for a developer tools startup', 'Developer tools', ARRAY['18:30','19:00','19:30'], '{"email":"guest","name":"guest","role":"guest","company":"guest","linkedin_url":"guest","goal":"guest","offers":"guest","wants":"guest","field":"guest","time_slots":"guest"}'),
('48291300-0000-4000-8000-000000000105', 'sam.okafor@example.com', 'Sam Okafor', 'SaaS founder', 'AgencyFlow', 'https://www.linkedin.com/in/ripple-test-sam-okafor', 'selling', 'Agency workflow software and automation advice', 'Agency owners seeking simpler client operations', 'B2B SaaS', ARRAY['19:00','19:30'], '{"email":"guest","name":"guest","role":"guest","company":"guest","linkedin_url":"guest","goal":"guest","offers":"guest","wants":"guest","field":"guest","time_slots":"guest"}'),
('48291300-0000-4000-8000-000000000106', 'olivia.martinez@example.com', 'Olivia Martinez', 'Agency owner', 'Soho Creative Studio', 'https://www.linkedin.com/in/ripple-test-olivia-martinez', 'learning', 'Brand strategy and introductions to agency owners', 'Tools to streamline client projects and reporting', 'Creative agencies', ARRAY['18:30','19:00','20:15'], '{"email":"guest","name":"guest","role":"guest","company":"guest","linkedin_url":"guest","goal":"guest","offers":"guest","wants":"guest","field":"guest","time_slots":"guest"}'),
('48291300-0000-4000-8000-000000000107', 'leo.kim@example.com', 'Leo Kim', 'Product designer', 'Union Square Design', 'https://www.linkedin.com/in/ripple-test-leo-kim', 'learning', 'UX reviews and product design workshops', 'Product leaders and new design techniques', 'Product design', ARRAY['19:30','20:15'], '{"email":"guest","name":"guest","role":"guest","company":"guest","linkedin_url":"guest","goal":"guest","offers":"guest","wants":"guest","field":"guest","time_slots":"guest"}'),
('48291300-0000-4000-8000-000000000108', 'nina.shah@example.com', 'Nina Shah', 'Fintech founder', 'Canal Payments', 'https://www.linkedin.com/in/ripple-test-nina-shah', 'raising', 'Fintech partnerships and payments expertise', 'Investors for a seed round and compliance advice', 'Fintech', ARRAY['18:30','19:00','20:15'], '{"email":"guest","name":"guest","role":"guest","company":"guest","linkedin_url":"guest","goal":"guest","offers":"guest","wants":"guest","field":"guest","time_slots":"guest"}'),
('48291300-0000-4000-8000-000000000109', 'ethan.williams@example.com', 'Ethan Williams', 'Growth marketer', 'Manhattan Growth', 'https://www.linkedin.com/in/ripple-test-ethan-williams', 'selling', 'Acquisition campaigns and growth audits', 'Founders seeking their first repeatable sales channel', 'Growth marketing', ARRAY['19:00','19:30','20:15'], '{"email":"guest","name":"guest","role":"guest","company":"guest","linkedin_url":"guest","goal":"guest","offers":"guest","wants":"guest","field":"guest","time_slots":"guest"}'),
('48291300-0000-4000-8000-000000000110', 'ava.thompson@example.com', 'Ava Thompson', 'Computer science student', 'NYC Student Ventures', 'https://www.linkedin.com/in/ripple-test-ava-thompson', 'learning', 'Research support and student community introductions', 'Career advice and startup experience', 'Education and technology', ARRAY['18:30','19:30'], '{"email":"guest","name":"guest","role":"guest","company":"guest","linkedin_url":"guest","goal":"guest","offers":"guest","wants":"guest","field":"guest","time_slots":"guest"}');

INSERT INTO public.guests (id, event_id, profile_id, name, email, invite_code, form_filled)
VALUES
('48291300-0000-4000-8000-000000000201','48291300-0000-4000-8000-000000000001','48291300-0000-4000-8000-000000000101','Maya Chen','maya.chen@example.com','TEST01',true),
('48291300-0000-4000-8000-000000000202','48291300-0000-4000-8000-000000000001','48291300-0000-4000-8000-000000000102','Jordan Brooks','jordan.brooks@example.com','TEST02',true),
('48291300-0000-4000-8000-000000000203','48291300-0000-4000-8000-000000000001','48291300-0000-4000-8000-000000000103','Priya Patel','priya.patel@example.com','TEST03',true),
('48291300-0000-4000-8000-000000000204','48291300-0000-4000-8000-000000000001','48291300-0000-4000-8000-000000000104','Alex Rivera','alex.rivera@example.com','TEST04',true),
('48291300-0000-4000-8000-000000000205','48291300-0000-4000-8000-000000000001','48291300-0000-4000-8000-000000000105','Sam Okafor','sam.okafor@example.com','TEST05',true),
('48291300-0000-4000-8000-000000000206','48291300-0000-4000-8000-000000000001','48291300-0000-4000-8000-000000000106','Olivia Martinez','olivia.martinez@example.com','TEST06',true),
('48291300-0000-4000-8000-000000000207','48291300-0000-4000-8000-000000000001','48291300-0000-4000-8000-000000000107','Leo Kim','leo.kim@example.com','TEST07',true),
('48291300-0000-4000-8000-000000000208','48291300-0000-4000-8000-000000000001','48291300-0000-4000-8000-000000000108','Nina Shah','nina.shah@example.com','TEST08',true),
('48291300-0000-4000-8000-000000000209','48291300-0000-4000-8000-000000000001','48291300-0000-4000-8000-000000000109','Ethan Williams','ethan.williams@example.com','TEST09',true),
('48291300-0000-4000-8000-000000000210','48291300-0000-4000-8000-000000000001','48291300-0000-4000-8000-000000000110','Ava Thompson','ava.thompson@example.com','TEST10',true);

-- Persistent, executable regression tests. Fixture mutations below are rolled back
-- by a caught, dedicated SQLSTATE, leaving precisely the requested seed rows.
DO $tests$
DECLARE
  n integer;
  denied boolean;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.events WHERE id = '48291300-0000-4000-8000-000000000001' AND name = 'Ripple Test Night NYC' AND city = 'New York' AND venue = 'Test venue, Lower Manhattan' AND capacity = 40 AND status = 'live' AND organiser_id IS NULL) THEN
    RAISE EXCEPTION 'Test failed: event seed fields';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.events WHERE id = '48291300-0000-4000-8000-000000000001' AND event_date = '2026-12-10 23:30:00+00'::timestamptz) THEN RAISE EXCEPTION 'Test failed: New York event time'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.events WHERE id = '48291300-0000-4000-8000-000000000001' AND guest_form_closes_at = '2026-12-07 23:30:00+00'::timestamptz) THEN RAISE EXCEPTION 'Test failed: form closes three days earlier'; END IF;
  SELECT count(*) INTO n FROM public.guests WHERE event_id = '48291300-0000-4000-8000-000000000001' AND form_filled AND email LIKE '%@example.com' AND invite_code ~ '^TEST(0[1-9]|10)$';
  IF n <> 10 THEN RAISE EXCEPTION 'Test failed: exactly ten completed demo guests'; END IF;
  SELECT count(*) INTO n FROM public.profiles p JOIN public.guests g ON g.profile_id = p.id WHERE g.event_id = '48291300-0000-4000-8000-000000000001' AND p.email = g.email AND cardinality(p.time_slots) BETWEEN 2 AND 3 AND p.field_sources ->> 'role' = 'guest';
  IF n <> 10 THEN RAISE EXCEPTION 'Test failed: ten matching profiles with evening slots and sources'; END IF;
  IF EXISTS (SELECT 1 FROM public.matches WHERE event_id = '48291300-0000-4000-8000-000000000001') THEN RAISE EXCEPTION 'Test failed: no seeded matches'; END IF;
  SELECT count(*) INTO n FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace s ON s.oid = c.relnamespace WHERE s.nspname = 'public' AND c.relname IN ('events','guests','profiles','matches') AND c.relrowsecurity;
  IF n <> 4 THEN RAISE EXCEPTION 'Test failed: RLS on all four tables'; END IF;
  IF has_table_privilege('anon','public.events','SELECT') OR has_table_privilege('anon','public.guests','SELECT') OR has_table_privilege('anon','public.profiles','SELECT') OR has_table_privilege('anon','public.matches','SELECT') THEN RAISE EXCEPTION 'Test failed: no anon reads'; END IF;
  BEGIN
    UPDATE public.profiles SET email = 'MAYA.CHEN@EXAMPLE.COM' WHERE id = '48291300-0000-4000-8000-000000000101';
    IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = '48291300-0000-4000-8000-000000000101' AND email = 'maya.chen@example.com') THEN RAISE EXCEPTION 'Test failed: normalise profile email'; END IF;
    denied := false;
    BEGIN UPDATE public.profiles SET field_sources = '{"role":"unknown"}' WHERE id = '48291300-0000-4000-8000-000000000101'; EXCEPTION WHEN check_violation THEN denied := true; END;
    IF NOT denied THEN RAISE EXCEPTION 'Test failed: reject unsupported field sources'; END IF;
    denied := false;
    BEGIN UPDATE public.profiles SET goal = 'invalid' WHERE id = '48291300-0000-4000-8000-000000000101'; EXCEPTION WHEN check_violation THEN denied := true; END;
    IF NOT denied THEN RAISE EXCEPTION 'Test failed: restrict profile goals'; END IF;
    denied := false;
    BEGIN UPDATE public.events SET status = 'invalid' WHERE id = '48291300-0000-4000-8000-000000000001'; EXCEPTION WHEN check_violation THEN denied := true; END;
    IF NOT denied THEN RAISE EXCEPTION 'Test failed: restrict event statuses'; END IF;
    denied := false;
    BEGIN INSERT INTO public.matches(event_id, guest_id, matched_guest_id) VALUES ('48291300-0000-4000-8000-000000000001','48291300-0000-4000-8000-000000000201','48291300-0000-4000-8000-000000000201'); EXCEPTION WHEN check_violation THEN denied := true; END;
    IF NOT denied THEN RAISE EXCEPTION 'Test failed: no self matches'; END IF;
    INSERT INTO public.matches(id,event_id,guest_id,matched_guest_id) VALUES ('48291300-0000-4000-8000-000000000301','48291300-0000-4000-8000-000000000001','48291300-0000-4000-8000-000000000201','48291300-0000-4000-8000-000000000202');
    PERFORM set_config('request.jwt.claims','{"sub":"48291300-0000-4000-8000-000000000901","email":"MAYA.CHEN@EXAMPLE.COM","role":"authenticated"}',true);
    SET LOCAL ROLE authenticated;
    SELECT count(*) INTO n FROM public.guests;
    IF n <> 1 THEN RAISE EXCEPTION 'Test failed: guest reads own rows only, case insensitive'; END IF;
    SELECT count(*) INTO n FROM public.profiles;
    IF n <> 1 THEN RAISE EXCEPTION 'Test failed: guest reads own profile only'; END IF;
    SELECT count(*) INTO n FROM public.events;
    IF n <> 0 THEN RAISE EXCEPTION 'Test failed: guest cannot read unowned event'; END IF;
    UPDATE public.profiles SET role = 'Test founder' WHERE id = '48291300-0000-4000-8000-000000000101';
    GET DIAGNOSTICS n = ROW_COUNT;
    IF n <> 1 THEN RAISE EXCEPTION 'Test failed: guest can update own profile'; END IF;
    UPDATE public.profiles SET role = 'Not permitted' WHERE id = '48291300-0000-4000-8000-000000000102';
    GET DIAGNOSTICS n = ROW_COUNT;
    IF n <> 0 THEN RAISE EXCEPTION 'Test failed: guest cannot update another profile'; END IF;
    UPDATE public.matches SET guest_said_yes = true WHERE id = '48291300-0000-4000-8000-000000000301';
    GET DIAGNOSTICS n = ROW_COUNT;
    IF n <> 1 THEN RAISE EXCEPTION 'Test failed: guest can update own yes'; END IF;
    IF NOT EXISTS (SELECT 1 FROM public.matches WHERE id = '48291300-0000-4000-8000-000000000301' AND guest_said_yes AND NOT both_said_yes) THEN RAISE EXCEPTION 'Test failed: one yes is not mutual'; END IF;
    denied := false;
    BEGIN UPDATE public.matches SET matched_said_yes = true WHERE id = '48291300-0000-4000-8000-000000000301'; EXCEPTION WHEN insufficient_privilege THEN denied := true; END;
    IF NOT denied THEN RAISE EXCEPTION 'Test failed: guest cannot change other yes'; END IF;
    denied := false;
    BEGIN UPDATE public.matches SET organiser_approved = true WHERE id = '48291300-0000-4000-8000-000000000301'; EXCEPTION WHEN insufficient_privilege THEN denied := true; END;
    IF NOT denied THEN RAISE EXCEPTION 'Test failed: guest cannot approve match'; END IF;
    PERFORM set_config('request.jwt.claims','{"sub":"48291300-0000-4000-8000-000000000902","email":"jordan.brooks@example.com","role":"authenticated"}',true);
    UPDATE public.matches SET matched_said_yes = true WHERE id = '48291300-0000-4000-8000-000000000301';
    GET DIAGNOSTICS n = ROW_COUNT;
    IF n <> 1 THEN RAISE EXCEPTION 'Test failed: matched guest can update own yes'; END IF;
    IF NOT EXISTS (SELECT 1 FROM public.matches WHERE id = '48291300-0000-4000-8000-000000000301' AND both_said_yes) THEN RAISE EXCEPTION 'Test failed: two yes replies generate mutual yes'; END IF;
    denied := false;
    BEGIN UPDATE public.matches SET guest_said_yes = false WHERE id = '48291300-0000-4000-8000-000000000301'; EXCEPTION WHEN insufficient_privilege THEN denied := true; END;
    IF NOT denied THEN RAISE EXCEPTION 'Test failed: matched guest cannot change other yes'; END IF;
    PERFORM set_config('request.jwt.claims','{"sub":"48291300-0000-4000-8000-000000000903","email":"stranger@example.com","role":"authenticated"}',true);
    SELECT count(*) INTO n FROM public.matches;
    IF n <> 0 THEN RAISE EXCEPTION 'Test failed: unrelated guest cannot read matches'; END IF;
    SET LOCAL ROLE postgres;
    UPDATE public.events SET organiser_id = '48291300-0000-4000-8000-000000000903' WHERE id = '48291300-0000-4000-8000-000000000001';
    SET LOCAL ROLE authenticated;
    SELECT count(*) INTO n FROM public.events;
    IF n <> 1 THEN RAISE EXCEPTION 'Test failed: organiser reads own event'; END IF;
    SELECT count(*) INTO n FROM public.guests;
    IF n <> 10 THEN RAISE EXCEPTION 'Test failed: organiser reads event guests'; END IF;
    SELECT count(*) INTO n FROM public.profiles;
    IF n <> 10 THEN RAISE EXCEPTION 'Test failed: organiser reads guest profiles without recursion'; END IF;
    UPDATE public.matches SET organiser_approved = true, meeting_spot = 'Test table' WHERE id = '48291300-0000-4000-8000-000000000301';
    GET DIAGNOSTICS n = ROW_COUNT;
    IF n <> 1 THEN RAISE EXCEPTION 'Test failed: organiser manages event matches'; END IF;
    UPDATE public.profiles SET role = 'Not permitted' WHERE id = '48291300-0000-4000-8000-000000000101';
    GET DIAGNOSTICS n = ROW_COUNT;
    IF n <> 0 THEN RAISE EXCEPTION 'Test failed: organiser profile access is read only'; END IF;
    RAISE SQLSTATE 'ZX001' USING MESSAGE = 'Rollback successful regression-test fixtures';
  EXCEPTION WHEN SQLSTATE 'ZX001' THEN NULL;
  END;
END;
$tests$;
