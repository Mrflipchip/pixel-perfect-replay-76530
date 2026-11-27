ALTER TABLE public.profiles
  ADD COLUMN person_type text,
  ADD COLUMN goals text[] NOT NULL DEFAULT '{}',
  ADD COLUMN want_types text[] NOT NULL DEFAULT '{}',
  ADD COLUMN field_scope text CHECK (field_scope IN ('field','open')),
  ADD COLUMN intro_line text CHECK (char_length(intro_line) <= 90),
  ADD COLUMN matchmaking_opt_in boolean;