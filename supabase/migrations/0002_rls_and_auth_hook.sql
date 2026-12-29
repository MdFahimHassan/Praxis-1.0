-- Praxis 1.0: Phase 2 security — RLS, explicit privileges, and Before User Created hook

-- 1. Non-exposed schema for internal RLS helpers (not in PostgREST api.schemas)
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

-- 2. Lock down direct table access for all browser roles (all writes go through RPCs)
revoke all on
  public.settings,
  public.allowed_emails,
  public.staff,
  public.profiles,
  public.teams,
  public.team_members,
  public.weeks,
  public.week_overrides,
  public.deadline_extensions,
  public.tasks,
  public.task_ticks,
  public.gates,
  public.review_log
from public, anon, authenticated;

revoke all on sequence public.review_log_id_seq from public, anon, authenticated;
revoke all on function public.set_updated_at() from public, anon, authenticated;

-- Grant read-only SELECT to authenticated (further scoped by RLS below); anon gets nothing
grant select on
  public.settings,
  public.allowed_emails,
  public.staff,
  public.profiles,
  public.teams,
  public.team_members,
  public.weeks,
  public.week_overrides,
  public.deadline_extensions,
  public.tasks,
  public.task_ticks,
  public.gates,
  public.review_log
to authenticated;

-- 3. Enable RLS on every table
alter table public.settings enable row level security;
alter table public.allowed_emails enable row level security;
alter table public.staff enable row level security;
alter table public.profiles enable row level security;
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.weeks enable row level security;
alter table public.week_overrides enable row level security;
alter table public.deadline_extensions enable row level security;
alter table public.tasks enable row level security;
alter table public.task_ticks enable row level security;
alter table public.gates enable row level security;
alter table public.review_log enable row level security;

-- 4. Security-definer internal RLS helpers (in private schema, never PostgREST-exposed)
create or replace function private.is_mentor()
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    return false;
  end if;

  return exists (
    select 1
    from auth.users u
    join public.staff s on s.email = lower(btrim(u.email))
    where u.id = v_uid
      and u.email is not null
  );
end;
$$;

create or replace function private.teams_are_announced()
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_raw text;
  v_announced_at timestamptz;
begin
  select s.value
  into v_raw
  from public.settings s
  where s.key = 'teams_announced_at';

  if v_raw is null or btrim(v_raw) = '' then
    return false;
  end if;

  begin
    v_announced_at := btrim(v_raw)::timestamptz;
  exception when data_exception then
    return false;
  end;

  return now() >= v_announced_at;
end;
$$;

-- Returns caller's team_id only after teams_announced_at and only if caller is approved and neither user nor team is disqualified
create or replace function private.my_visible_team_id()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or not private.teams_are_announced() then
    return null;
  end if;

  return (
    select tm.team_id
    from public.team_members tm
    join public.profiles p on p.user_id = tm.user_id
    join public.teams t on t.id = tm.team_id
    where tm.user_id = v_uid
      and p.status = 'approved'
      and p.disqualified_at is null
      and t.disqualified_at is null
  );
end;
$$;

revoke all on function private.is_mentor() from public, anon, authenticated;
revoke all on function private.teams_are_announced() from public, anon, authenticated;
revoke all on function private.my_visible_team_id() from public, anon, authenticated;

-- Needed by Postgres when evaluating RLS policies as `authenticated` (not exposed via PostgREST)
grant execute on function private.is_mentor() to authenticated;
grant execute on function private.my_visible_team_id() to authenticated;

-- 5. RLS SELECT policies (no INSERT/UPDATE/DELETE policies; writes are RPC-only)

-- Mentor-only tables
create policy settings_mentor_select
  on public.settings
  for select
  to authenticated
  using (private.is_mentor());

create policy allowed_emails_mentor_select
  on public.allowed_emails
  for select
  to authenticated
  using (private.is_mentor());

create policy staff_mentor_select
  on public.staff
  for select
  to authenticated
  using (private.is_mentor());

create policy review_log_mentor_select
  on public.review_log
  for select
  to authenticated
  using (private.is_mentor());

-- Schedule and task metadata for any signed-in user
create policy weeks_authenticated_select
  on public.weeks
  for select
  to authenticated
  using (true);

create policy tasks_authenticated_select
  on public.tasks
  for select
  to authenticated
  using (true);

-- Student self-only rows (prevents reading teammates' student_id, email, batch, skill, or raw ticks)
create policy profiles_self_or_mentor_select
  on public.profiles
  for select
  to authenticated
  using (user_id = auth.uid() or private.is_mentor());

create policy task_ticks_self_or_mentor_select
  on public.task_ticks
  for select
  to authenticated
  using (user_id = auth.uid() or private.is_mentor());

-- Team-scoped rows (visible to approved, non-disqualified team members only once teams are announced, or always to mentors)
create policy teams_team_or_mentor_select
  on public.teams
  for select
  to authenticated
  using (
    private.is_mentor()
    or id = private.my_visible_team_id()
  );

create policy team_members_team_or_mentor_select
  on public.team_members
  for select
  to authenticated
  using (
    private.is_mentor()
    or team_id = private.my_visible_team_id()
  );

create policy gates_team_or_mentor_select
  on public.gates
  for select
  to authenticated
  using (
    private.is_mentor()
    or team_id = private.my_visible_team_id()
  );

create policy week_overrides_team_or_mentor_select
  on public.week_overrides
  for select
  to authenticated
  using (
    private.is_mentor()
    or team_id = private.my_visible_team_id()
  );

create policy deadline_extensions_team_or_mentor_select
  on public.deadline_extensions
  for select
  to authenticated
  using (
    private.is_mentor()
    or team_id = private.my_visible_team_id()
  );

-- 6. Before User Created Auth Hook
-- Allows university G Suite domain (from settings.gsuite_domain) or any email in public.staff.
create or replace function public.hook_before_user_created(event jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_domain text;
begin
  v_email := lower(btrim(coalesce(event -> 'user' ->> 'email', '')));

  if v_email = '' or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    return jsonb_build_object(
      'error', jsonb_build_object(
        'http_code', 403,
        'message', 'A valid email address is required to sign in.'
      )
    );
  end if;

  if exists (select 1 from public.staff s where s.email = v_email) then
    return '{}'::jsonb;
  end if;

  select lower(btrim(s.value))
  into v_domain
  from public.settings s
  where s.key = 'gsuite_domain';

  if v_domain is not null
     and v_domain <> ''
     and split_part(v_email, '@', 2) = v_domain then
    return '{}'::jsonb;
  end if;

  return jsonb_build_object(
    'error', jsonb_build_object(
      'http_code', 403,
      'message', 'Sign in with your university G Suite account.'
    )
  );
end;
$$;

grant usage on schema public to supabase_auth_admin;
revoke all on function public.hook_before_user_created(jsonb) from public, anon, authenticated;
grant execute on function public.hook_before_user_created(jsonb) to supabase_auth_admin;
