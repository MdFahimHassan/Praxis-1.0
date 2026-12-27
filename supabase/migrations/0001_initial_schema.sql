-- Praxis 1.0: Initial schema (Phase 1)
-- Tables: settings, allowed_emails, staff, profiles, teams, team_members,
--         weeks, week_overrides, deadline_extensions, tasks, task_ticks,
--         gates, review_log

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- 1. Key-value configuration (G Suite domain, schedule dates, shared mentor contact)
create table public.settings (
  key text primary key check (key = btrim(key) and key <> ''),
  value text not null,
  updated_at timestamptz not null default now()
);

create trigger settings_set_updated_at
before update on public.settings
for each row execute function public.set_updated_at();

-- 2. Approved BUCC R&D member email whitelist
create table public.allowed_emails (
  email text primary key
    check (email = lower(btrim(email)) and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  added_at timestamptz not null default now()
);

-- 3. Staff (single role: mentor, full permissions)
create table public.staff (
  email text primary key
    check (email = lower(btrim(email)) and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  name text not null check (name = btrim(name) and length(name) >= 1),
  role text not null default 'mentor' check (role = 'mentor'),
  created_at timestamptz not null default now()
);

create unique index staff_name_lower_idx on public.staff (lower(name));

-- 4. Student registration profiles (no availability; preferred_role kept separate from assigned team role)
create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique
    check (email = lower(btrim(email)) and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  name text not null check (name = btrim(name) and length(name) >= 2),
  student_id text not null unique check (student_id ~ '^([0-9]{8}|[0-9]{10})$'),
  department text not null check (department = btrim(department) and length(department) >= 2),
  batch text not null check (batch = btrim(batch) and length(batch) >= 2),
  github text not null
    check (length(github) between 1 and 39 and github ~ '^[A-Za-z0-9]+(-[A-Za-z0-9]+)*$'),
  preferred_role text not null check (preferred_role in ('leaf', 'root', 'vine', 'any')),
  skill smallint not null check (skill between 1 and 4),
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  disqualified_at timestamptz,
  disqualified_reason text check (disqualified_reason is null or length(btrim(disqualified_reason)) <= 280),
  disqualified_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

-- 5. Teams (no fixed mentor; names unique ignoring case)
create table public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name = btrim(name) and length(name) between 1 and 40),
  stack text not null default 'web-ai' check (stack in ('web-ai', 'crud', 'bot')),
  disqualified_at timestamptz,
  disqualified_reason text check (disqualified_reason is null or length(btrim(disqualified_reason)) <= 280),
  disqualified_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index teams_name_lower_idx on public.teams (lower(name));

create trigger teams_set_updated_at
before update on public.teams
for each row execute function public.set_updated_at();

-- 6. Team memberships (one team per user; distinct official roles per team)
create table public.team_members (
  team_id uuid not null references public.teams (id) on delete cascade,
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  role text not null check (role in ('leaf', 'root', 'vine')),
  joined_at timestamptz not null default now(),
  primary key (team_id, user_id),
  unique (user_id),
  unique (team_id, role)
);

-- 7. Programme weeks (UTC+6 schedule stored as timestamptz)
create table public.weeks (
  week smallint primary key check (week between 1 and 4),
  opens_at timestamptz not null,
  closes_at timestamptz not null,
  review_ends_at timestamptz not null,
  check (closes_at > opens_at),
  check (review_ends_at > closes_at)
);

-- 8. Manual mentor overrides to open a week early/bypass previous gate
create table public.week_overrides (
  team_id uuid not null references public.teams (id) on delete cascade,
  week smallint not null references public.weeks (week) on delete cascade,
  opened_by uuid references auth.users (id) on delete set null,
  opened_at timestamptz not null default now(),
  primary key (team_id, week)
);

-- 9. Per-team deadline extensions (optional custom review cutoff; default preserves 12h review window)
create table public.deadline_extensions (
  team_id uuid not null references public.teams (id) on delete cascade,
  week smallint not null references public.weeks (week) on delete cascade,
  extended_closes_at timestamptz not null,
  extended_review_ends_at timestamptz,
  reason text check (reason is null or length(btrim(reason)) <= 280),
  granted_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (team_id, week),
  check (extended_review_ends_at is null or extended_review_ends_at > extended_closes_at)
);

create trigger deadline_extensions_set_updated_at
before update on public.deadline_extensions
for each row execute function public.set_updated_at();

-- 10. Tasks metadata (prose remains in src/data/tasks.json)
create table public.tasks (
  id text primary key check (id = btrim(id) and id <> ''),
  week smallint not null references public.weeks (week) on delete cascade,
  role text not null check (role in ('leaf', 'root', 'vine', 'team')),
  kind text not null check (kind in ('core', 'stretch'))
);

create index tasks_week_role_kind_idx on public.tasks (week, role, kind);

-- 11. Student task ticks (keyed by user_id so handle/role edits never orphan progress)
create table public.task_ticks (
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  task_id text not null references public.tasks (id) on delete cascade,
  ticked_at timestamptz not null default now(),
  primary key (user_id, task_id)
);

-- 12. Team gate submissions (one row per team/week; no row means not-sent)
create table public.gates (
  team_id uuid not null references public.teams (id) on delete cascade,
  week smallint not null references public.weeks (week) on delete cascade,
  status text not null check (status in ('in-review', 'needs-fixes', 'passed')),
  proofs jsonb not null default '{}'::jsonb check (jsonb_typeof(proofs) = 'object'),
  submitted_by uuid references public.profiles (user_id) on delete set null,
  first_sent_at timestamptz not null default now(),
  sent_at timestamptz not null default now(),
  reviewer_email text references public.staff (email) on update cascade on delete set null,
  reviewer_name text,
  note text check (note is null or length(note) <= 280),
  reviewed_at timestamptz,
  primary key (team_id, week),
  check (
    (status = 'in-review' and note is null and reviewed_at is null and reviewer_email is null and reviewer_name is null)
    or (status = 'passed' and reviewed_at is not null and reviewer_name is not null)
    or (status = 'needs-fixes' and reviewed_at is not null and reviewer_name is not null and note is not null and length(btrim(note)) > 0)
  )
);

-- 13. Immutable audit log of gate submissions, reviews, and disbanded team gates
create table public.review_log (
  id bigint generated always as identity primary key,
  team_id uuid not null,
  team_name text not null,
  week smallint not null check (week between 1 and 4),
  action text not null check (action in ('submitted', 'passed', 'needs-fixes', 'disbanded')),
  proofs jsonb not null default '{}'::jsonb check (jsonb_typeof(proofs) = 'object'),
  actor_id uuid references auth.users (id) on delete set null,
  actor_email text,
  actor_name text,
  note text check (note is null or length(note) <= 280),
  created_at timestamptz not null default now()
);

create index review_log_team_week_idx on public.review_log (team_id, week, created_at desc);
