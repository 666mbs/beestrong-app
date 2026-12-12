-- BeeStrong initial schema.
-- One coach (role = 'coach'), many adult clients (role = 'client').
-- Row-level security: clients only ever see their own rows; the coach sees all client rows.


-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'client' check (role in ('coach', 'client')),
  full_name text,
  -- Neutral age gate result. We store only "is an adult", never the birth date.
  is_adult boolean not null default false,
  goals text,
  equipment text,
  training_days_per_week int check (training_days_per_week between 0 and 7),
  -- PAR-Q+ style screening answers: { "q1": false, ... } plus clearance acknowledgement.
  screening jsonb,
  screening_flagged boolean not null default false,
  accepted_terms_version text,
  accepted_terms_at timestamptz,
  onboarded_at timestamptz,
  push_token text,
  created_at timestamptz not null default now()
);

-- Clients may never promote themselves to coach.
create or replace function public.prevent_role_change()
returns trigger language plpgsql as $$
begin
  if new.role is distinct from old.role and coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'role cannot be changed from the app';
  end if;
  return new;
end $$;

create trigger profiles_role_guard before update on public.profiles
  for each row execute function public.prevent_role_change();

-- Create a profile row automatically for every new auth user.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'));
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_coach()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'coach');
$$;

-- ---------------------------------------------------------------------------
-- Exercise library (coach-owned, with demo videos in Storage)
-- ---------------------------------------------------------------------------
create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  cues text,          -- how to do it
  purpose text,       -- why we do it
  equipment text,
  video_path text,    -- path inside the 'exercise-videos' bucket
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Workouts assigned to a client
-- ---------------------------------------------------------------------------
create table public.workouts (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references public.profiles (id) on delete cascade,
  client_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  coach_notes text,
  scheduled_for date not null default current_date,
  created_at timestamptz not null default now()
);
create index workouts_client_idx on public.workouts (client_id, scheduled_for);

create table public.workout_items (
  id uuid primary key default gen_random_uuid(),
  workout_id uuid not null references public.workouts (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id) on delete restrict,
  section text not null default 'main' check (section in ('warmup', 'main', 'cooldown')),
  block_label text,   -- e.g. 'Circuit 1'
  position int not null default 0,
  sets int,
  reps text,          -- '10', '8-12', '30s', '10 each side'
  load text,          -- '20 lb', 'Red band', 'Bodyweight'
  rest text,
  notes text
);
create index workout_items_workout_idx on public.workout_items (workout_id, position);

-- ---------------------------------------------------------------------------
-- After-workout check-in (log)
-- ---------------------------------------------------------------------------
create table public.workout_logs (
  id uuid primary key default gen_random_uuid(),
  workout_id uuid not null references public.workouts (id) on delete cascade,
  client_id uuid not null references public.profiles (id) on delete cascade,
  completed_at timestamptz not null default now(),
  effort int check (effort between 1 and 10),
  had_pain boolean not null default false,
  pain_notes text,
  notes text,
  coach_reply text,
  replied_at timestamptz,
  unique (workout_id, client_id)
);

create table public.item_logs (
  id uuid primary key default gen_random_uuid(),
  log_id uuid not null references public.workout_logs (id) on delete cascade,
  item_id uuid not null references public.workout_items (id) on delete cascade,
  sets_done int,
  reps_done text,
  load_used text
);

-- ---------------------------------------------------------------------------
-- Weekly check-in
-- ---------------------------------------------------------------------------
create table public.checkins (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles (id) on delete cascade,
  week_start date not null,
  energy int check (energy between 1 and 5),
  sleep int check (sleep between 1 and 5),
  stress int check (stress between 1 and 5),
  soreness int check (soreness between 1 and 5),
  workouts_completed int,
  had_pain boolean not null default false,
  pain_notes text,
  wins text,
  struggles text,
  question text,
  coach_reply text,
  replied_at timestamptz,
  created_at timestamptz not null default now(),
  unique (client_id, week_start)
);

-- ---------------------------------------------------------------------------
-- Coach <-> client messages (one thread per client)
-- ---------------------------------------------------------------------------
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index messages_client_idx on public.messages (client_id, created_at);

-- Reports (App Store 1.2: users can report objectionable content)
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  message_id uuid references public.messages (id) on delete set null,
  reason text not null,
  created_at timestamptz not null default now()
);

-- Sign in with Apple refresh tokens, needed to revoke on account deletion.
-- Not exposed to the app at all (no policies = no access except service role).
create table public.apple_tokens (
  user_id uuid primary key references auth.users (id) on delete cascade,
  refresh_token text not null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.exercises enable row level security;
alter table public.workouts enable row level security;
alter table public.workout_items enable row level security;
alter table public.workout_logs enable row level security;
alter table public.item_logs enable row level security;
alter table public.checkins enable row level security;
alter table public.messages enable row level security;
alter table public.reports enable row level security;
alter table public.apple_tokens enable row level security;

-- profiles
create policy "read own profile or coach reads all" on public.profiles
  for select using (id = auth.uid() or public.is_coach());
create policy "clients can see the coach profile" on public.profiles
  for select using (role = 'coach');
create policy "update own profile" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

-- exercises: everyone signed in can read the library; only the coach writes.
create policy "signed-in users read exercises" on public.exercises
  for select using (auth.uid() is not null);
create policy "coach manages exercises" on public.exercises
  for all using (public.is_coach() and coach_id = auth.uid())
  with check (public.is_coach() and coach_id = auth.uid());

-- workouts
create policy "client reads own workouts" on public.workouts
  for select using (client_id = auth.uid() or public.is_coach());
create policy "coach manages workouts" on public.workouts
  for all using (public.is_coach()) with check (public.is_coach() and coach_id = auth.uid());

create policy "read items of visible workouts" on public.workout_items
  for select using (exists (
    select 1 from public.workouts w
    where w.id = workout_id and (w.client_id = auth.uid() or public.is_coach())));
create policy "coach manages items" on public.workout_items
  for all using (public.is_coach()) with check (public.is_coach());

-- workout logs
create policy "client reads own logs" on public.workout_logs
  for select using (client_id = auth.uid() or public.is_coach());
create policy "client writes own logs" on public.workout_logs
  for insert with check (client_id = auth.uid() and exists (
    select 1 from public.workouts w where w.id = workout_id and w.client_id = auth.uid()));
create policy "client edits own logs" on public.workout_logs
  for update using (client_id = auth.uid()) with check (client_id = auth.uid());
create policy "coach replies to logs" on public.workout_logs
  for update using (public.is_coach()) with check (public.is_coach());

create policy "read item logs" on public.item_logs
  for select using (exists (
    select 1 from public.workout_logs l
    where l.id = log_id and (l.client_id = auth.uid() or public.is_coach())));
create policy "client writes item logs" on public.item_logs
  for insert with check (exists (
    select 1 from public.workout_logs l where l.id = log_id and l.client_id = auth.uid()));

-- weekly check-ins
create policy "client reads own checkins" on public.checkins
  for select using (client_id = auth.uid() or public.is_coach());
create policy "client writes own checkins" on public.checkins
  for insert with check (client_id = auth.uid());
create policy "client edits own checkins" on public.checkins
  for update using (client_id = auth.uid()) with check (client_id = auth.uid());
create policy "coach replies to checkins" on public.checkins
  for update using (public.is_coach()) with check (public.is_coach());

-- messages
create policy "participants read thread" on public.messages
  for select using (client_id = auth.uid() or public.is_coach());
create policy "participants send" on public.messages
  for insert with check (
    sender_id = auth.uid() and (client_id = auth.uid() or public.is_coach()));
create policy "participants mark read" on public.messages
  for update using (client_id = auth.uid() or public.is_coach());

-- reports
create policy "users file reports" on public.reports
  for insert with check (reporter_id = auth.uid());
create policy "coach reads reports" on public.reports
  for select using (public.is_coach());

-- Coach-side fields on logs/check-ins: clients may not write coach_reply.
create or replace function public.guard_coach_reply()
returns trigger language plpgsql as $$
begin
  if not public.is_coach() and (new.coach_reply is distinct from old.coach_reply
      or new.replied_at is distinct from old.replied_at) then
    raise exception 'only the coach can reply';
  end if;
  return new;
end $$;
create trigger checkins_reply_guard before update on public.checkins
  for each row execute function public.guard_coach_reply();
create trigger logs_reply_guard before update on public.workout_logs
  for each row execute function public.guard_coach_reply();

-- Messages can only be marked read, never rewritten.
create or replace function public.guard_message_update()
returns trigger language plpgsql as $$
begin
  if new.body is distinct from old.body or new.sender_id is distinct from old.sender_id
     or new.client_id is distinct from old.client_id or new.created_at is distinct from old.created_at then
    raise exception 'messages cannot be edited';
  end if;
  return new;
end $$;
create trigger messages_update_guard before update on public.messages
  for each row execute function public.guard_message_update();

-- Realtime for chat
alter publication supabase_realtime add table public.messages;

-- ---------------------------------------------------------------------------
-- Storage: private bucket for exercise demo videos
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('exercise-videos', 'exercise-videos', false, 524288000,
        array['video/mp4', 'video/quicktime', 'video/x-m4v'])
on conflict (id) do nothing;

create policy "signed-in users watch videos" on storage.objects
  for select using (bucket_id = 'exercise-videos' and auth.uid() is not null);
create policy "coach uploads videos" on storage.objects
  for insert with check (bucket_id = 'exercise-videos' and public.is_coach());
create policy "coach updates videos" on storage.objects
  for update using (bucket_id = 'exercise-videos' and public.is_coach());
create policy "coach deletes videos" on storage.objects
  for delete using (bucket_id = 'exercise-videos' and public.is_coach());
