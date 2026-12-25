-- Run once in the Supabase SQL editor. The daily GitHub workflow calls keepalive().
create table if not exists public.keepalive (
  id int primary key check (id = 1),
  pinged_at timestamptz not null default now()
);
-- No policies: nobody can read or change the table directly.
alter table public.keepalive enable row level security;

-- Can only refresh the one timestamp.
create or replace function public.keepalive()
returns timestamptz
language sql
security definer
set search_path = ''
as $$
  insert into public.keepalive (id) values (1)
  on conflict (id) do update set pinged_at = now()
  returning pinged_at;
$$;

revoke all on function public.keepalive() from public;
grant execute on function public.keepalive() to anon;